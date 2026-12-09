"""Rebuild the RE notebook using the original official DM-Font implementation."""
import json
from pathlib import Path

here = Path(__file__).resolve().parent
path = here / 'RE_DMFont_Colab.ipynb'
old = json.loads(path.read_text(encoding='utf-8'))
bridge = old['cells'][3]


def md(text):
    return {'cell_type': 'markdown', 'metadata': {}, 'source': text.splitlines(keepends=True)}


def code(text):
    return {'cell_type': 'code', 'metadata': {}, 'execution_count': None, 'outputs': [], 'source': text.splitlines(keepends=True)}


def embed(filename):
    content = (here / filename).read_text(encoding='utf-8')
    return f"from pathlib import Path\nPath('/content/{filename}').write_text({content!r}, encoding='utf-8')\n"


cells = [
    md('# RE × 원본 DM-Font GPU 실험\nColab GPU를 선택하고 순서대로 실행하세요. Colab GPU 실행과 체크포인트 호환성은 아직 검증되지 않았습니다. 개인정보가 없는 실제 손글씨 샘플로 시작하세요.'),
    code("import sys, torch\nprint('Python:', sys.version, 'PyTorch:', torch.__version__)\nprint('CUDA:', torch.cuda.is_available())\nassert torch.cuda.is_available(), '런타임에서 GPU를 선택하세요.'\nprint('GPU:', torch.cuda.get_device_name(0))\n"),
    code("from pathlib import Path\nimport subprocess, sys\nrepo = Path('/content/dmfont')\nif not (repo / 'models/ma_core.py').exists():\n    subprocess.run(['git', 'clone', '--depth', '1', 'https://github.com/clovaai/dmfont.git', str(repo)], check=True)\nsubprocess.run([sys.executable, '-m', 'pip', 'install', '-q', 'pyyaml', 'h5py', 'fonttools', 'sconf', 'tqdm', 'pillow', 'numpy'], check=True)\nprint('Original DM-Font repository:', repo)\n"),
    bridge,
    code(embed('colab_re_adapter.py') + "import sys\nsys.path.insert(0, '/content')\nimport colab_re_adapter as adapter\n"),
    code(embed('original_dmfont.py') + embed('checkpoint_validation.py') + "from original_dmfont import load_original_model, check_coverage, generate, validate_png\nfrom checkpoint_validation import fetch_official_checkpoint\n"),
    md('## 1. RE 요청 업로드\nRE 편지 화면에서 실제 손글씨 사진으로 글자를 모으고 테스트할 새 글자 2~3개가 포함된 문장의 요청 ZIP을 내보내세요. 참조 글자의 초성·중성·종성이 목표 글자에 필요한 구성 요소를 포함해야 합니다.'),
    code("from google.colab import files\nfrom pathlib import Path\nuploaded = files.upload()\nrequests = [Path(name) for name in uploaded if name.lower().endswith('.zip')]\nif len(requests) != 1:\n    raise ValueError('RE 요청 ZIP을 하나 업로드하세요.')\nrequest_path = requests[0]\n"),
    md('## 2. 체크포인트부터 RE ZIP까지 순서대로 검증\n공식 릴리스 메타데이터의 크기와 제공되는 경우 SHA-256을 비교하고, `weights_only=True` 및 엄격 로드를 사용합니다. 중간에 실패하면 이후 단계는 실행하지 않습니다. 참조 구성 요소가 부족하면 RE에서 글자를 추가하고 다시 실행하세요.'),
    code("import io, json, zipfile\nfrom PIL import Image\nfrom IPython.display import display\nresult_zip = Path('/content/re-dmfont-result.zip')\nresult_zip.unlink(missing_ok=True)\ntry:\n    print('1 CHECKPOINT_DOWNLOAD: 진행')\n    info = fetch_official_checkpoint('/content/korean-handwriting.pth')\n    print('1 CHECKPOINT_DOWNLOAD: SUCCESS', info)\n    print('2 MODEL_CREATE / 3 CHECKPOINT_LOAD: 진행')\n    model, decompose = load_original_model(repo, '/content/korean-handwriting.pth')\n    print('4 RE_REFERENCE_INPUT: 진행')\n    manifest, images = adapter.read_re_request(request_path)\n    targets = manifest['targetChars'][:3]\n    if len(targets) < 2:\n        raise ValueError('부족한 한글 2~3개를 포함한 요청 ZIP을 사용하세요.')\n    gaps = {c: v for c, v in check_coverage(images, targets, decompose).items() if v}\n    if gaps:\n        raise ValueError(f'참조 글자의 구성 요소 부족: {gaps}')\n    print('4 RE_REFERENCE_INPUT: SUCCESS', '참조:', ''.join(images), '대상:', ''.join(targets))\n    print('5 MODEL_INFERENCE: 진행')\n    generated = generate(model, decompose, images, targets)\n    if set(generated) != set(targets):\n        raise ValueError('생성된 글자 목록이 요청과 다릅니다.')\n    print('5 MODEL_INFERENCE: SUCCESS', list(generated))\n    for char, raw in generated.items():\n        validate_png(raw)\n        print('후보:', char)\n        display(Image.open(io.BytesIO(raw)))\n    print('6 PNG_VALIDATION: SUCCESS — 글자 정확도는 직접 확인하세요.')\n    result_manifest = adapter.write_re_result(manifest, generated, result_zip)\n    with zipfile.ZipFile(result_zip) as archive:\n        output = json.loads(archive.read('manifest.json'))\n        expected = {'manifest.json'} | {f'images/{ord(c):x}.png' for c in targets}\n        if archive.testzip() is not None or set(archive.namelist()) != expected or output != {'version': 1, 'type': 're-dmfont-result', 'profileId': adapter._profiles[manifest['profileId']], 'characters': targets}:\n            raise ValueError('RE 결과 ZIP 구조 또는 프로필이 일치하지 않습니다.')\n        for c in targets:\n            validate_png(archive.read(f'images/{ord(c):x}.png'))\n    print('7 RE_ZIP: SUCCESS', result_zip)\nexcept Exception as exc:\n    result_zip.unlink(missing_ok=True)\n    print('실패:', type(exc).__name__, str(exc))\n    raise\n"),
    code("if not result_zip.is_file():\n    raise RuntimeError('검증된 RE 결과 ZIP이 없습니다. 앞 셀을 성공시켜 주세요.')\nfiles.download(str(result_zip))\n"),
]
path.write_text(json.dumps({'cells': cells, 'metadata': {'accelerator': 'GPU', 'kernelspec': {'display_name': 'Python 3', 'language': 'python', 'name': 'python3'}}, 'nbformat': 4, 'nbformat_minor': 5}, ensure_ascii=False, indent=1), encoding='utf-8')
print('Updated', path)
