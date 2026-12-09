"""Opt-in real public Eruku Space probe; only sends the repository's synthetic sample."""
import json
import sys
import time
from pathlib import Path
import requests
from PIL import Image

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'ai' / 'handwriting' / 'work' / 'public-eruku-probe'
BASE = 'https://heriun-eruku-korean-demo.hf.space'
OUT.mkdir(parents=True, exist_ok=True)
sample = OUT / 'synthetic_line.png'
with Image.open(ROOT / 'docs' / 'handwriting-synthetic-sample.png') as img:
    img.crop((0, 0, img.width, 195)).save(sample)

session = requests.Session()
api = None
if '--authenticated' in sys.argv:
    from huggingface_hub import get_token, HfApi
    token = get_token()
    if not token:
        raise SystemExit('Hugging Face CLI login is required; do not paste a token into chat.')
    session.headers['Authorization'] = 'Bearer ' + token
    api = HfApi(token=token)
    try:
        quota = api.get_zero_gpu_quota()
        print(f'quota_before_remaining_seconds={quota.remaining}', flush=True)
    except Exception:
        print('quota_before=unavailable (token may need billing usage read permission)', flush=True)
for i in (1, 2):
    start = time.monotonic()
    try:
        with sample.open('rb') as f:
            up = session.post(BASE + '/gradio_api/upload', files={'files': ('synthetic_line.png', f, 'image/png')}, timeout=45)
        up.raise_for_status()
        path = up.json()[0]
        payload = {'model_name': 'Eruku', 'style_image': {'path': path, 'meta': {'_type': 'gradio.FileData'}},
                   'style_text': '사랑하는 가족에게 따뜻한 마음을 전합니다.', 'gen_text': '사랑해',
                   'cfg_scale': 1.5, 'ink_cfg': 2.0, 'steps': 20, 'seed': 0, 'bbox_crop': True}
        submitted = session.post(BASE + '/gradio_api/call/v2/generate', json=payload, timeout=45)
        submitted.raise_for_status()
        event = submitted.json()['event_id']
        response = session.get(BASE + '/gradio_api/call/generate/' + event, stream=True, timeout=(20, 180))
        response.raise_for_status()
        kind = None
        for raw in response.iter_lines(decode_unicode=True):
            if not raw: continue
            if raw.startswith('event:'): kind = raw[6:].strip()
            elif raw.startswith('data:') and kind in ('complete', 'error'):
                data = json.loads(raw[5:].strip())
                if kind == 'error': raise RuntimeError('Remote inference error: ' + str(data))
                if not data or not data[0]: raise RuntimeError('No image returned: ' + str(data))
                url = data[0].get('url')
                if not url or not url.startswith(BASE + '/'): raise RuntimeError('Unexpected output URL')
                result = session.get(url, timeout=45)
                result.raise_for_status()
                import io
                with Image.open(io.BytesIO(result.content)) as im:
                    original_format = im.format
                    im.load()
                    target = OUT / f'real_generated_verified_{i}.png'
                    im.save(target, format='PNG')
                print(f'run={i} seconds={time.monotonic()-start:.2f} status={data[1]} remote_format={original_format} converted_png={target}', flush=True)
                break
        else: raise RuntimeError('Stream ended without completion')
    except Exception as exc:
        print(f'run={i} seconds={time.monotonic()-start:.2f} error={type(exc).__name__}: {exc}', flush=True)
        break
if api:
    try:
        quota = api.get_zero_gpu_quota()
        print(f'quota_after_remaining_seconds={quota.remaining}', flush=True)
    except Exception:
        print('quota_after=unavailable', flush=True)
