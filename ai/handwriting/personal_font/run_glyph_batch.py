"""Private Kaggle experiment: sequential, individually labelled Eruku glyphs."""
import json
import hashlib
import os
import platform
import time
import traceback
from pathlib import Path

os.environ['CUDA_VISIBLE_DEVICES'] = '0'
os.environ.setdefault('HF_HOME', '/kaggle/temp/re-eruku-hf')
INPUT = Path('/kaggle/input')
OUTPUT = Path('/kaggle/working/re-glyph-results')
OUTPUT.mkdir(parents=True, exist_ok=True)
start = time.perf_counter()
report = {'success': False, 'python': platform.python_version(), 'glyphs': []}

def save():
    report['total_seconds'] = round(time.perf_counter() - start, 3)
    tmp = OUTPUT / 'report.tmp'
    tmp.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    tmp.replace(OUTPUT / 'report.json')

try:
    import torch
    from huggingface_hub import snapshot_download
    from PIL import Image, ImageOps
    from transformers import AutoConfig, AutoModel

    matches = [p.parent for p in INPUT.rglob('glyph-request.json') if (p.parent / 'reference.png').is_file()]
    if len(matches) != 1:
        raise ValueError('Exactly one private glyph request and reference are required.')
    request = json.loads((matches[0] / 'glyph-request.json').read_text(encoding='utf-8'))
    style, targets = request.get('styleText', '').strip(), request.get('glyphs')
    if not style or len(style) > 100 or not isinstance(targets, list) or not 1 <= len(targets) <= 500 or any(not isinstance(c, str) or len(c) != 1 or not '가' <= c <= '힣' for c in targets) or len(set(targets)) != len(targets):
        raise ValueError('Expected a reference transcription and 1–500 unique Hangul syllables.')
    digest = hashlib.sha256((matches[0] / 'reference.png').read_bytes()).hexdigest()
    if request.get('reference_sha256') != digest:
        raise ValueError('Reference image does not match the request.')
    report['reference_sha256'] = digest
    if not (3, 11) <= tuple(__import__('sys').version_info[:2]) < (3, 13) or not torch.cuda.is_available():
        raise RuntimeError('Python 3.11/3.12 and CUDA are required.')
    with Image.open(matches[0] / 'reference.png') as image:
        image.verify()
    with Image.open(matches[0] / 'reference.png') as image:
        if min(image.size) < 8 or image.width * image.height > 16_000_000:
            raise ValueError('Reference image dimensions are invalid.')
        reference = ImageOps.exif_transpose(image).convert('RGB')
    report['gpu'] = torch.cuda.get_device_name(0)
    t = time.perf_counter()
    for repo in ('HERIUN/eruku_korean', 'HERIUN/emuru_vae_korean'):
        snapshot_download(repo_id=repo)
    report['download_seconds'] = round(time.perf_counter() - t, 3)
    t = time.perf_counter()
    config = AutoConfig.from_pretrained('HERIUN/eruku_korean', trust_remote_code=True)
    if config.vae_name_or_path != 'HERIUN/emuru_vae_korean':
        raise RuntimeError('Unexpected VAE configuration.')
    model = AutoModel.from_pretrained('HERIUN/eruku_korean', trust_remote_code=True).eval().cuda()
    torch.cuda.synchronize()
    report['load_seconds'] = round(time.perf_counter() - t, 3)
    save()
    for char in targets:
        t = time.perf_counter()
        entry = {'character': char, 'file': f'U+{ord(char):04X}.png', 'status': 'failed'}
        try:
            torch.cuda.reset_peak_memory_stats()
            with torch.inference_mode():
                result = model.generate_handwriting(style_image=reference, style_text=style, gen_text=char, cfg_scale=1.5)
            torch.cuda.synchronize()
            if not isinstance(result, Image.Image) or min(result.size) < 2 or result.convert('L').getextrema()[0] >= 245:
                raise ValueError('Generated image is empty or invalid.')
            result.save(OUTPUT / entry['file'], format='PNG')
            with Image.open(OUTPUT / entry['file']) as image:
                image.verify()
            entry.update(status='generated', seconds=round(time.perf_counter()-t, 3), peak_gpu_reserved_bytes=torch.cuda.max_memory_reserved())
        except Exception as exc:
            entry.update(error_type=type(exc).__name__, error=str(exc)[:300])
            (OUTPUT / entry['file']).unlink(missing_ok=True)
        report['glyphs'].append(entry)
        save()
        print(f"{len(report['glyphs'])}/{len(targets)}: {char} {entry['status']}", flush=True)
    report['success'] = all(item['status'] == 'generated' for item in report['glyphs'])
except Exception as exc:
    report.update(error_type=type(exc).__name__, error=str(exc)[:500])
    traceback.print_exc()
    raise
finally:
    save()
