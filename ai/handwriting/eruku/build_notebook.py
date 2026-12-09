import json
from pathlib import Path


def cell(kind, source):
    result = {'cell_type': kind, 'metadata': {}, 'source': source.splitlines(keepends=True)}
    if kind == 'code': result.update(execution_count=None, outputs=[])
    return result


cells = [
    cell('markdown', '''# RE 손글씨 실험 — Eruku Korean (무료 Colab)
이 노트북은 실험용입니다. 무료 GPU가 할당될 때만 실행하세요. 모델 생성 품질은 확인이 필요합니다.
RE에서 받은 요청 ZIP에는 개인 손편지가 포함됩니다. Google Colab과 Hugging Face에 코드를 내려받고 실행합니다.
'''),
    cell('code', '''import subprocess, sys
print('Python:', sys.version, flush=True)
if not ((3, 11) <= sys.version_info[:2] < (3, 13)): raise RuntimeError('공식 프로젝트는 Python 3.11~3.12를 사용합니다. Colab 런타임 버전을 확인하세요.')
try:
    subprocess.run(['nvidia-smi'], check=True)
except (FileNotFoundError, subprocess.CalledProcessError) as error:
    raise RuntimeError('GPU를 확인할 수 없습니다. 무료 GPU를 선택하거나 나중에 다시 시도하세요.') from error
'''),
    cell('code', '''# 공식 프로젝트에서 명시한 추론 의존성. 설치 실패 시 오류를 확인하세요.
subprocess.run([sys.executable, '-m', 'pip', 'install', 'torch==2.9.0', 'torchvision==0.24.0', 'transformers>=5.5,<6', 'diffusers>=0.32', 'accelerate>=1.0', 'einops>=0.8', 'safetensors>=0.4', 'opencv-python-headless>=4.10', 'pillow>=10'], check=True)
print('설치 완료. 런타임에서 패키지 충돌이나 재시작 요청이 나오면 재시작 후 첫 셀부터 다시 실행하세요.')
'''),
    cell('code', '''from google.colab import files
from PIL import Image
from IPython.display import display
import json, zipfile, io
generated = None
reference = None
request = None
print('RE에서 내려받은 re-eruku-request.zip을 선택하세요.')
uploads = files.upload()
if len(uploads) != 1: raise ValueError('요청 ZIP 한 개만 선택하세요.')
raw = next(iter(uploads.values()))
if len(raw) > 12 * 1024 * 1024: raise ValueError('요청 ZIP이 너무 큽니다.')
with zipfile.ZipFile(io.BytesIO(raw)) as z:
    infos = z.infolist()
    if len(infos) != 2 or {item.filename for item in infos} != {'request.json', 'reference.png'}: raise ValueError('RE 요청 ZIP 형식이 아닙니다.')
    if any(item.file_size > 10 * 1024 * 1024 for item in infos): raise ValueError('요청 내용이 너무 큽니다.')
    request = json.loads(z.read('request.json').decode('utf-8'))
    reference = Image.open(io.BytesIO(z.read('reference.png'))).convert('RGB')
if request.get('version') != 1 or request.get('type') != 're-handwriting-line-request': raise ValueError('지원하지 않는 요청입니다.')
style_text, target_text = request.get('styleText', ''), request.get('targetText', '')
if not isinstance(style_text, str) or not isinstance(target_text, str) or not style_text.strip() or not target_text.strip() or len(style_text) > 100 or len(target_text) > 30: raise ValueError('요청 문장을 확인하세요.')
print('참조 문장:', style_text, '\\n생성할 문장:', target_text, '\\n요청 ID:', request.get('requestId'))
display(reference)
'''),
    cell('markdown', '''## 공식 모델 실행
다음 셀은 Hugging Face 모델의 원격 Python 코드를 실행합니다(`trust_remote_code=True`). 무료 Colab의 네트워크와 GPU 할당에 따라 실패할 수 있습니다. 모델과 짝인 한국어 VAE도 내려받습니다.
'''),
    cell('code', '''import torch
from transformers import AutoModel, AutoConfig
MODEL_ID = 'HERIUN/eruku_korean'
generated = None
model = None
if not torch.cuda.is_available(): raise RuntimeError('PyTorch에서 CUDA GPU를 사용할 수 없습니다. 런타임을 다시 시작해 확인하세요.')
print('PyTorch:', torch.__version__, 'GPU:', torch.cuda.get_device_name(0), flush=True)
print('공식 설정 확인 중:', MODEL_ID, flush=True)
config = AutoConfig.from_pretrained(MODEL_ID, trust_remote_code=True)
print('설정된 VAE:', config.vae_name_or_path, flush=True)
if config.vae_name_or_path != 'HERIUN/emuru_vae_korean': raise RuntimeError('공식 설정의 한국어 VAE 경로가 바뀌었습니다. 호환성을 확인하세요.')
print('모델 가중치와 한국어 VAE 다운로드 및 로드 중 (첫 실행 시 수 GB)', flush=True)
model = AutoModel.from_pretrained(MODEL_ID, trust_remote_code=True).eval().cuda()
print('단계 1: 모델 및 VAE 로드 성공', flush=True)
'''),
    cell('code', '''generated = None
if model is None or reference is None or request is None: raise RuntimeError('요청 ZIP 업로드와 모델 로드를 먼저 성공해야 합니다.')
print('단계 2: 실제 추론 시작 · 생성 문장:', target_text, flush=True)
with torch.inference_mode():
    generated = model.generate_handwriting(style_image=reference, style_text=style_text, gen_text=target_text, cfg_scale=1.5)
if not isinstance(generated, Image.Image): raise TypeError('모델이 PIL 이미지를 반환하지 않았습니다.')
print('실제 추론 반환:', generated.size, generated.mode)
display(generated)
'''),
    cell('code', '''from pathlib import Path
if generated is None: raise RuntimeError('실제 모델 추론이 성공하지 않았습니다.')
if generated.width < 2 or generated.height < 2: raise RuntimeError('결과 이미지 크기가 비정상입니다.')
if generated.convert('L').getextrema()[0] >= 245: raise RuntimeError('생성 이미지가 비어 보입니다. 다시 추론해 주세요.')
output = Path('/content/re-eruku-result.png')
generated.save(output, format='PNG')
with Image.open(output) as check:
    check.verify()
print('단계 3: PNG 저장 및 파일 검사 성공:', output, output.stat().st_size, 'bytes')
print('글자 내용과 필체는 눈으로 확인하세요. 이미지가 저장됐다는 사실만으로 정확성이 확인되지는 않습니다.')
files.download(str(output))
'''),
]

notebook = {'cells': cells, 'metadata': {'kernelspec': {'display_name': 'Python 3', 'language': 'python', 'name': 'python3'}, 'colab': {'name': 'RE_Eruku_Colab.ipynb'}}, 'nbformat': 4, 'nbformat_minor': 5}
Path(__file__).with_name('RE_Eruku_Colab.ipynb').write_text(json.dumps(notebook, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
