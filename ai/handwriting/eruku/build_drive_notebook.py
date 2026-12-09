"""Derive the Drive experiment from the existing interactive notebook.

Run build_notebook.py first. No Google credentials or network access are needed.
"""
import copy
import json
from pathlib import Path

root = Path(__file__).parent
notebook = json.loads((root / 'RE_Eruku_Colab.ipynb').read_text(encoding='utf-8'))
notebook = copy.deepcopy(notebook)
notebook['metadata']['colab']['name'] = 'RE_Eruku_Drive.ipynb'

def replace_once(source, old, new):
    if source.count(old) != 1:
        raise ValueError('The original notebook changed; review the Drive adapter before rebuilding.')
    return source.replace(old, new, 1)

notebook['cells'][0]['source'] = '''# RE Eruku — Google Drive 반자동 실험
Colab에서 GPU를 선택한 뒤 런타임 → 모두 실행을 누르세요. Drive 연결 승인은 직접 해야 합니다.
내 드라이브의 RE_Handwriting/request.zip에서 기존 RE 요청을 읽고 같은 폴더의 results에 PNG를 저장합니다.
개인 손편지와 결과는 Google Drive에 저장됩니다. 이것은 상시 서버가 아니며 자동으로 실행되거나 감시하지 않습니다.
'''.splitlines(keepends=True)

upload_old = '''print('RE에서 내려받은 re-eruku-request.zip을 선택하세요.')
uploads = files.upload()
if len(uploads) != 1: raise ValueError('요청 ZIP 한 개만 선택하세요.')
raw = next(iter(uploads.values()))'''
upload_new = '''from pathlib import Path
from google.colab import drive
drive.mount('/content/drive')
workspace = Path('/content/drive/MyDrive/RE_Handwriting')
input_path = workspace / 'request.zip'
if not input_path.is_file(): raise FileNotFoundError(f'{input_path} 파일이 없습니다. RE 요청 ZIP을 이 위치에 저장하세요.')
if input_path.stat().st_size > 12 * 1024 * 1024: raise ValueError('요청 ZIP이 너무 큽니다.')
raw = input_path.read_bytes()
print('Drive 요청 읽음:', input_path)'''

output_old = '''output = Path('/content/re-eruku-result.png')
generated.save(output, format='PNG')
with Image.open(output) as check:
    check.verify()
print('단계 3: PNG 저장 및 파일 검사 성공:', output, output.stat().st_size, 'bytes')
print('글자 내용과 필체는 눈으로 확인하세요. 이미지가 저장됐다는 사실만으로 정확성이 확인되지는 않습니다.')
files.download(str(output))'''
output_new = '''import hashlib, uuid, zipfile
request_id = str(uuid.UUID(request['requestId']))
if request_id != request['requestId'].lower(): raise ValueError('요청 ID 형식이 올바르지 않습니다.')
result_dir = workspace / 'results' / request_id
# 같은 요청의 이전 결과를 덮어쓰지 않습니다. 재생성하려면 RE에서 새 요청을 준비하세요.
result_dir.mkdir(parents=True, exist_ok=False)
output = result_dir / 're-eruku-result.png'
generated.save(output, format='PNG')
with Image.open(output) as check:
    check.verify()
metadata = {'version': 1, 'type': 're-eruku-experiment-result', 'requestId': request_id,
            'targetText': target_text, 'model': MODEL_ID, 'vae': config.vae_name_or_path,
            'sha256': hashlib.sha256(output.read_bytes()).hexdigest()}
manifest_path = result_dir / 'result.json'
manifest_path.write_text(json.dumps(metadata, ensure_ascii=False, indent=2), encoding='utf-8')
with zipfile.ZipFile(result_dir / 'result.zip', 'w', compression=zipfile.ZIP_DEFLATED) as z:
    z.write(output, 're-eruku-result.png')
    z.write(manifest_path, 'result.json')
print('단계 3: 실제 추론 PNG를 Drive에 저장:', output, flush=True)
print('요청 식별자:', request_id, '| SHA-256:', metadata['sha256'])
print('그림의 내용과 필체가 올바른지는 직접 확인하세요. RE에는 PNG를 가져오세요.')'''

changes = {'upload': False, 'output': False, 'dependencies': False}
for cell in notebook['cells']:
    if cell['cell_type'] != 'code':
        continue
    source = ''.join(cell['source'])
    if "'torchvision==0.24.0'," in source:
        source = replace_once(source, "'torchvision==0.24.0',", "'torchvision==0.24.0', 'torchaudio==2.9.0',")
        changes['dependencies'] = True
    if upload_old in source:
        source = replace_once(source, upload_old, upload_new)
        changes['upload'] = True
    if output_old in source:
        source = replace_once(source, output_old, output_new)
        changes['output'] = True
    cell['source'] = source.splitlines(keepends=True)
if not all(changes.values()):
    raise ValueError(f'Original notebook contract changed: {changes}')

(root / 'RE_Eruku_Drive.ipynb').write_text(json.dumps(notebook, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
