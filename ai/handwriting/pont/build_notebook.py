"""Build the experimental Colab notebook; this does not run Pont."""
import json
from pathlib import Path


def md(source):
    return {"cell_type": "markdown", "metadata": {}, "source": source.splitlines(keepends=True)}


def code(source):
    return {"cell_type": "code", "metadata": {}, "execution_count": None, "outputs": [], "source": source.splitlines(keepends=True)}


cells = [
    md('''# RE Pont 실험 — 실행 결과 미검증
위에서 아래로 한 셀씩 실행하세요. Colab GPU가 필요합니다. 원본 Pont는 한 음절 스타일 이미지 하나를 요구합니다.
공식 저장소와 파일을 신뢰할 수 있는지 직접 확인하세요. **pickle 파일은 코드를 실행할 수 있으므로 출처를 확인한 공식 파일만 사용하세요.**
추론 결과는 RE의 기존 ZIP이 아닙니다. 이 노트북은 RE에 자동 적용하지 않습니다.
'''),
    code('''import os, sys, subprocess, json, pathlib, hashlib, shutil, time
from google.colab import files
from IPython.display import display
ROOT = pathlib.Path('/content/pont')
ENV = pathlib.Path('/content/pont-env')
PY = str(ENV / 'bin/python')
def run(args, **kwargs):
    print('실행:', ' '.join(map(str, args)), flush=True)
    subprocess.run(list(map(str, args)), check=True, **kwargs)
run(['nvidia-smi'])
print('GPU 정보가 위에 표시되어야 합니다. Colab 런타임 유형에서 GPU를 선택하세요.')
'''),
    md('''## 1. 공식 코드와 Python 환경
원본의 Python 3.8 환경을 별도 생성합니다. 설치는 오래 걸리고 현재 Colab과 호환되지 않을 수 있습니다. 오류가 나면 그 셀에서 중단하세요.
'''),
    code('''if not ROOT.exists():
    run(['git', 'clone', 'https://github.com/AIKU-Official/pont.git', ROOT])
run(['git', '-C', ROOT, 'rev-parse', 'HEAD'])
for path in ['inference.py', 'environment.yaml', 'model/data_loader/loader.py', 'model/configs/Korean_scratch.yml']:
    if not (ROOT / path).is_file(): raise FileNotFoundError(f'공식 저장소 파일 누락: {path}')
'''),
    code('''# 공식 환경 정의를 그대로 사용하되 전용 prefix에 설치합니다.
# micromamba 설치 후 원본 environment.yaml의 Linux/pip 패키지 해석을 시도합니다.
import requests, tarfile, io
response = requests.get('https://micro.mamba.pm/api/micromamba/linux-64/latest', timeout=120)
response.raise_for_status()
with tarfile.open(fileobj=io.BytesIO(response.content), mode='r:bz2') as archive:
    member = archive.extractfile('bin/micromamba')
    if member is None: raise RuntimeError('micromamba 실행 파일을 찾지 못했습니다')
    with open('/content/micromamba', 'wb') as target: shutil.copyfileobj(member, target)
os.chmod('/content/micromamba', 0o755)
env = dict(os.environ, MAMBA_ROOT_PREFIX='/content/mamba-root', PIP_EXTRA_INDEX_URL='https://download.pytorch.org/whl/cu118')
if not (ENV / 'bin/python').exists():
    run(['/content/micromamba', 'create', '-y', '-p', ENV, '-f', ROOT / 'environment.yaml'], env=env)
run([PY, '-c', 'import torch; print("torch", torch.__version__, "CUDA", torch.cuda.is_available()); assert torch.cuda.is_available(), "CUDA 사용 불가"'])
'''),
    md('''## 2. 공식 리소스 업로드
공식 [Google Drive 폴더](https://drive.google.com/drive/folders/1ozXdHYltBdBwAfijK-rD4ESfh3XqXvBE)에서 `final_model.pt`를 받아 업로드하세요. 크기와 SHA-256은 기록용이며 공식 해시와 대조하지 않으면 진위 증명이 아닙니다.
원본은 별도로 `unifont.pickle`을 요구합니다. 공식 배포 파일을 구하지 못하면 중단하세요. 임의의 pickle 또는 다른 글꼴로 대체하지 마세요.
'''),
    code('''print('공식 final_model.pt를 선택하세요')
uploaded = files.upload()
if set(uploaded) != {'final_model.pt'}: raise ValueError('final_model.pt 하나를 선택하세요')
CKPT = ROOT / 'model/ckpt/final_model.pt'
CKPT.parent.mkdir(parents=True, exist_ok=True)
shutil.move('/content/final_model.pt', CKPT)
def digest(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for part in iter(lambda: f.read(1024 * 1024), b''): h.update(part)
    return h.hexdigest()
print('체크포인트 바이트:', CKPT.stat().st_size, 'SHA-256:', digest(CKPT))
if CKPT.stat().st_size < 1000000: raise ValueError('파일이 너무 작습니다. 다운로드 오류 또는 HTML인지 확인하세요.')
print('다운로드 출처 및 체크섬의 공식 대조는 사용자가 확인해야 합니다.')
'''),
    code('''print('신뢰할 수 있는 공식 unifont.pickle을 선택하세요. 없으면 실행을 중단하세요.')
uploaded = files.upload()
if set(uploaded) != {'unifont.pickle'}: raise ValueError('공식 unifont.pickle 하나가 필요합니다')
CONTENT = pathlib.Path('/home/aikusrv04/pont_korean/data/unifont.pickle')
CONTENT.parent.mkdir(parents=True, exist_ok=True)
shutil.move('/content/unifont.pickle', CONTENT)
print('콘텐츠 파일 바이트:', CONTENT.stat().st_size, 'SHA-256:', digest(CONTENT))
print('주의: 원본 코드는 이 pickle을 실행 가능한 형식으로 읽습니다.')
'''),
    md('''## 3. 손글씨 한 음절 사진 업로드
흰 종이의 어두운 글씨 한 글자만 사각형에 잘라 PNG 또는 JPG로 준비하세요. 공식 데모는 170×170을 권장하고 실제 코드는 회색조 128×128으로 변환합니다. 이 단계는 원본 글자가 제대로 잘렸는지 눈으로 확인해야 합니다.
'''),
    code('''print('실제 손글씨 한 음절 PNG/JPG를 선택하세요')
uploaded = files.upload()
if len(uploaded) != 1: raise ValueError('이미지 한 장을 선택하세요')
from PIL import Image
source = pathlib.Path('/content') / next(iter(uploaded))
with Image.open(source) as im:
    im.verify()
STYLE = pathlib.Path('/content/pont_style.png')
with Image.open(source) as im:
    print('스타일 원본:', im.size, im.mode)
    display(im.copy())
    im.convert('RGB').save(STYLE)
'''),
    md('''## 4. 체크포인트 로드 별도 확인
공식 모델을 생성한 후 가중치를 안전한 `weights_only` 방식으로 읽고 `strict=True`로 비교합니다. 실패하면 추론을 실행하지 마세요. 체크포인트에 맞지 않는 다른 저장소 모델로 바꾸지 않습니다.
'''),
    code('''check = r"""
import torch
from model.utils.parse_config import cfg, cfg_from_file, assert_and_infer_cfg
from model.models.unet import UNetModel
cfg_from_file('model/configs/Korean_scratch.yml'); assert_and_infer_cfg()
model = UNetModel(in_channels=cfg.MODEL.IN_CHANNELS, model_channels=cfg.MODEL.EMB_DIM, out_channels=cfg.MODEL.OUT_CHANNELS, num_res_blocks=cfg.MODEL.NUM_RES_BLOCKS, attention_resolutions=(1,1), channel_mult=(1,1), num_heads=cfg.MODEL.NUM_HEADS, context_dim=cfg.MODEL.EMB_DIM)
print('단계: 원본 UNet 생성 성공', flush=True)
state = torch.load('model/ckpt/final_model.pt', map_location='cpu', weights_only=True)
model.load_state_dict(state, strict=True)
print('단계: 체크포인트 strict 로드 성공', flush=True)
"""
run([PY, '-c', check], cwd=ROOT)
'''),
    md('''## 5. 문장 생성
원본은 한글 음절과 공백 외의 문자(마침표 포함)를 **삭제**합니다. 아래 셀은 삭제되는 문자를 알리고 한글·공백만 추론합니다. 결과의 실제 텍스트가 원문과 다르므로 RE에 바로 적용할 수 없습니다. 각 문장은 별도 출력 폴더를 사용합니다.
원본은 Stable Diffusion VAE도 별도로 내려받습니다. 원본 모델 주소가 막혔거나 권한/라이선스 조건이 맞지 않으면 오류가 납니다. 오류를 기록하고 중단하세요.
'''),
    code('''sentences = [
    '사랑하는 가족에게 따뜻한 마음을 전합니다.',
    '오늘도 웃음 가득한 하루를 보내세요.',
    '고맙고 소중한 추억을 오래 간직할게요.',
]
# 원본 기본 주소. 접근 불가 시 권리와 호환성을 확인한 경로를 직접 지정하세요.
vae_repository = 'runwayml/stable-diffusion-v1-5'
run_dir = pathlib.Path('/content/pont-experiment') / time.strftime('%Y%m%d-%H%M%S')
run_dir.mkdir(parents=True, exist_ok=False)
manifest = []
for i, original in enumerate(sentences, 1):
    text = ''.join(ch for ch in original if '가' <= ch <= '힣' or ch == ' ')
    omitted = ''.join(ch for ch in original if not ('가' <= ch <= '힣' or ch == ' '))
    print('원문:', original, '추론 입력:', text, '제외:', repr(omitted), flush=True)
    if not text.strip(): raise ValueError('생성 가능한 한글이 없습니다')
    if '쒨' in text: raise ValueError('원본 코드에서 쒨은 공백 표식으로 사용됩니다.')
    verify_text = "from model.data_loader.loader import letters; import sys; missing=sorted(set(sys.argv[1])-set(letters)-{' '}); print('지원되지 않는 글자:', missing); assert not missing, '콘텐츠 목록에 없는 음절'"
    run([PY, '-c', verify_text, text], cwd=ROOT)
    out = run_dir / f'sentence_{i}'
    # upstream torch.load uses pickle by default. Patch it within this isolated process.
    launcher = "import torch,runpy,sys; old=torch.load; torch.load=lambda *a,**k: old(*a,**dict(k,weights_only=True)); sys.argv=['inference.py']+sys.argv[1:]; runpy.run_path('inference.py',run_name='__main__')"
    run([PY, '-c', launcher, '--one_dm', CKPT, '--input_sentence', text, '--style_path', STYLE, '--output_path', out, '--stable_dif_path', vae_repository], cwd=ROOT)
    output = out / (text + '.png')
    if not output.is_file(): raise FileNotFoundError(f'문장 결과 없음: {output}')
    with Image.open(output) as img:
        img.verify()
    with Image.open(output) as img:
        print('생성 PNG:', output, img.size, img.mode)
        display(img.copy())
    manifest.append({'requested_text': original, 'generated_text': text, 'omitted': omitted, 'output': str(output.relative_to(run_dir))})
    (run_dir / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
print('실제 실행과 PNG 검사는 위 성공 메시지 및 이미지로 확인하세요.')
'''),
    md('''## 6. 결과 내려받기
위 추론이 성공한 경우에만 실행하세요. ZIP은 실험 기록용이며 기존 RE의 DM-Font 결과 ZIP과 다릅니다.
'''),
    code('''if len(manifest) != len(sentences): raise RuntimeError('모든 문장의 추론이 완료되지 않았습니다')
archive = shutil.make_archive(str(run_dir), 'zip', run_dir)
print('실험 결과 ZIP:', archive)
files.download(archive)
'''),
]

notebook = {"cells": cells, "metadata": {"kernelspec": {"display_name": "Python 3", "language": "python", "name": "python3"}, "colab": {"name": "RE_Pont_Validation.ipynb"}}, "nbformat": 4, "nbformat_minor": 5}
Path(__file__).with_name('RE_Pont_Validation.ipynb').write_text(json.dumps(notebook, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
