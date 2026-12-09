"""Experimental single-process Eruku API; model execution remains unverified locally."""
import hmac
import io
import logging
import os
import threading
import unicodedata
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.responses import Response
from PIL import Image, ImageOps, UnidentifiedImageError

MODEL_ID = 'HERIUN/eruku_korean'
VAE_ID = 'HERIUN/emuru_vae_korean'
os.environ.setdefault('HF_HOME', str(Path(__file__).resolve().parent.parent / 'work' / 'hf-cache'))
MAX_BYTES = 10 * 1024 * 1024
MAX_PIXELS = 16_000_000
Image.MAX_IMAGE_PIXELS = MAX_PIXELS
log = logging.getLogger('eruku')
lock = threading.Lock()


def load_model(device):
    import torch
    from transformers import AutoConfig, AutoModel

    if device not in {'cpu', 'cuda'}:
        raise RuntimeError('ERUKU_DEVICE must be cpu or cuda')
    if device == 'cuda' and not torch.cuda.is_available():
        raise RuntimeError('ERUKU_DEVICE=cuda but CUDA is unavailable')
    config = AutoConfig.from_pretrained(MODEL_ID, trust_remote_code=True)
    if config.vae_name_or_path != VAE_ID:
        raise RuntimeError('Unexpected VAE in upstream model configuration')
    model = AutoModel.from_pretrained(MODEL_ID, trust_remote_code=True).eval().to(device)
    return model, torch


@asynccontextmanager
async def lifespan(app):
    device = os.getenv('ERUKU_DEVICE', 'cpu').lower()
    app.state.model, app.state.torch = load_model(device)
    app.state.device = device
    yield
    app.state.model = None


app = FastAPI(title='RE Eruku experimental inference', lifespan=lifespan)


def validate_image(raw, content_type):
    if content_type not in {'image/png', 'image/jpeg'}:
        raise HTTPException(415, 'PNG 또는 JPEG 이미지를 선택해 주세요.')
    if not raw or len(raw) > MAX_BYTES:
        raise HTTPException(413, '이미지는 10MB 이하여야 합니다.')
    try:
        with Image.open(io.BytesIO(raw)) as image:
            if image.format not in {'PNG', 'JPEG'} or (image.format == 'PNG') != (content_type == 'image/png'):
                raise HTTPException(415, '이미지 형식이 일치하지 않습니다.')
            if image.width < 8 or image.height < 8 or image.width * image.height > MAX_PIXELS:
                raise HTTPException(400, '이미지 크기가 올바르지 않습니다.')
            image.verify()
        with Image.open(io.BytesIO(raw)) as image:
            image = ImageOps.exif_transpose(image)
            # Composite transparent PNGs over white, as the model expects dark ink on light paper.
            if 'A' in image.getbands():
                rgba = image.convert('RGBA')
                background = Image.new('RGBA', rgba.size, 'white')
                image = Image.alpha_composite(background, rgba).convert('RGB')
            return image.convert('RGB')
    except HTTPException:
        raise
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError):
        raise HTTPException(400, '이미지를 읽을 수 없습니다.') from None


def normalize_text(text, maximum, label, required):
    value = unicodedata.normalize('NFC', text).strip()
    if (required and not value) or len(value) > maximum or '\n' in value or '\r' in value:
        raise HTTPException(400, f'{label}은 한 줄 {maximum}자 이하여야 합니다.')
    return value


@app.get('/health')
def health():
    return {'ready': getattr(app.state, 'model', None) is not None, 'device': getattr(app.state, 'device', None)}


@app.post('/generate')
async def generate(image: UploadFile = File(...), style_text: str = Form(''), gen_text: str = Form(...), authorization: str = Header('')):
    token = os.getenv('ERUKU_API_TOKEN', '')
    if token and not hmac.compare_digest(authorization, f'Bearer {token}'):
        raise HTTPException(401, '인증에 실패했습니다.')
    style_text = normalize_text(style_text, 100, '참조 문장', False)
    gen_text = normalize_text(gen_text, 30, '생성 문장', True)
    raw = await image.read(MAX_BYTES + 1)
    reference = validate_image(raw, image.content_type)
    if not lock.acquire(blocking=False):
        raise HTTPException(429, '이미 생성 중입니다. 잠시 후 다시 시도해 주세요.')
    try:
        import anyio
        def infer():
            with app.state.torch.inference_mode():
                return app.state.model.generate_handwriting(style_image=reference, style_text=style_text, gen_text=gen_text, cfg_scale=1.5)
        result = await anyio.to_thread.run_sync(infer, abandon_on_cancel=False)
        if not isinstance(result, Image.Image) or result.width < 2 or result.height < 2 or result.width * result.height > MAX_PIXELS:
            raise RuntimeError('Invalid model output')
        if result.convert('L').getextrema()[0] >= 245:
            raise RuntimeError('Empty model output')
        output = io.BytesIO()
        result.save(output, format='PNG')
        return Response(output.getvalue(), media_type='image/png', headers={'Cache-Control': 'no-store'})
    except Exception:
        log.exception('Eruku inference failed')
        raise HTTPException(502, '손글씨 생성에 실패했습니다.') from None
    finally:
        lock.release()
