"""Experimental Kaggle batch inference; use only non-personal test input."""
import json
import os
import platform
import sys
import time
import traceback
from pathlib import Path

os.environ['CUDA_VISIBLE_DEVICES'] = '0'
os.environ.setdefault('HF_HOME', '/kaggle/temp/re-eruku-hf')
INPUT_ROOT = Path('/kaggle/input')
OUTPUT = Path('/kaggle/working/re-eruku-results')
OUTPUT.mkdir(parents=True, exist_ok=True)
report = {'success': False, 'stages_completed': [], 'lines': [], 'python': platform.python_version()}
start = time.perf_counter()

def save_report():
    report['total_seconds'] = round(time.perf_counter() - start, 3)
    (OUTPUT / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')

try:
    import torch
    from huggingface_hub import snapshot_download
    from PIL import Image, ImageOps
    from transformers import AutoConfig, AutoModel

    if not (3, 11) <= sys.version_info[:2] < (3, 13):
        raise RuntimeError('Python 3.11 또는 3.12가 필요합니다.')
    if not torch.cuda.is_available():
        raise RuntimeError('CUDA GPU가 없습니다. Kaggle 무료 GPU 설정을 확인하세요.')
    report.update(torch=torch.__version__, cuda=torch.version.cuda, gpu=torch.cuda.get_device_name(0), gpu_total_bytes=torch.cuda.get_device_properties(0).total_memory)
    print('Python:', report['python'], 'PyTorch:', report['torch'], 'CUDA:', report['cuda'], 'GPU:', report['gpu'], flush=True)
    candidates = [p.parent for p in INPUT_ROOT.rglob('request.json') if p.parent.name == 're-eruku-input' and (p.parent / 'reference.png').is_file()]
    if len(candidates) != 1:
        raise RuntimeError(f'비공개 입력 데이터셋을 하나만 연결해야 합니다. 발견된 입력: {len(candidates)}')
    input_dir = candidates[0]
    request = json.loads((input_dir / 'request.json').read_text(encoding='utf-8'))
    request_id = request.get('requestId')
    if not isinstance(request_id, str) or len(request_id) > 80:
        raise ValueError('요청 ID가 올바르지 않습니다.')
    report['requestId'] = request_id
    style = request.get('styleText', '').strip()
    lines = request.get('lines')
    if not style or len(style) > 100 or not isinstance(lines, list) or not 1 <= len(lines) <= 20 or any(not isinstance(x, str) or not x.strip() or len(x) > 30 or '\n' in x for x in lines):
        raise ValueError('참조 문장과 1~20개 생성 문장(줄당 30자 이하)을 확인하세요.')
    with Image.open(input_dir / 'reference.png') as image:
        image.verify()
    with Image.open(input_dir / 'reference.png') as image:
        if image.width * image.height > 16_000_000 or min(image.size) < 8:
            raise ValueError('참조 이미지의 크기가 올바르지 않습니다.')
        reference = ImageOps.exif_transpose(image).convert('RGB')
    download_start = time.perf_counter()
    for repo in ('HERIUN/eruku_korean', 'HERIUN/emuru_vae_korean'):
        snapshot_download(repo_id=repo)
    report['download_seconds'] = round(time.perf_counter() - download_start, 3)
    report['stages_completed'].append('download')
    save_report()
    load_start = time.perf_counter()
    config = AutoConfig.from_pretrained('HERIUN/eruku_korean', trust_remote_code=True)
    if config.vae_name_or_path != 'HERIUN/emuru_vae_korean':
        raise RuntimeError('모델의 한국어 VAE 설정이 예상과 다릅니다.')
    model = AutoModel.from_pretrained('HERIUN/eruku_korean', trust_remote_code=True).eval().cuda()
    torch.cuda.synchronize()
    report['load_seconds'] = round(time.perf_counter() - load_start, 3)
    report['stages_completed'].append('model_loaded')
    save_report()
    for index, text in enumerate(lines, 1):
        tick = time.perf_counter()
        torch.cuda.reset_peak_memory_stats()
        with torch.inference_mode():
            generated = model.generate_handwriting(style_image=reference, style_text=style, gen_text=text.strip(), cfg_scale=1.5)
        torch.cuda.synchronize()
        elapsed = round(time.perf_counter() - tick, 3)
        if not isinstance(generated, Image.Image) or min(generated.size) < 2 or generated.convert('L').getextrema()[0] >= 245:
            raise RuntimeError(f'{index}번째 추론 결과가 비어 있거나 이미지가 아닙니다.')
        output = OUTPUT / f'line-{index:02}.png'
        generated.save(output, format='PNG')
        with Image.open(output) as check:
            check.verify()
        report['lines'].append({'index': index, 'text': text.strip(), 'file': output.name, 'seconds': elapsed, 'width': generated.width, 'height': generated.height, 'peak_gpu_allocated_bytes': torch.cuda.max_memory_allocated(), 'peak_gpu_reserved_bytes': torch.cuda.max_memory_reserved()})
        if index in (1, 3, 5, 20):
            report['stages_completed'].append(f'{index}_lines')
        save_report()
        print(f'{index}/{len(lines)} PNG 저장 및 검사 성공 · {elapsed:.2f}초', flush=True)
    report['success'] = True
except Exception as exc:
    report['error_type'] = type(exc).__name__
    report['error'] = str(exc)[:1000]
    traceback.print_exc()
    raise
finally:
    save_report()
