"""Unpack one Labs request batch into a new, local-only Kaggle dataset folder."""
import argparse
import json
import re
import zipfile
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('zip_path', type=Path)
parser.add_argument('--output', type=Path, required=True)
parser.add_argument('--username', required=True)
parser.add_argument('--dataset', required=True, help='new Kaggle dataset slug')
parser.add_argument('--batch', type=int, default=1)
parser.add_argument('--kernel-output', type=Path, required=True)
args = parser.parse_args()
dataset_path, kernel_path = args.output.resolve(), args.kernel_output.resolve()
if dataset_path == kernel_path or dataset_path in kernel_path.parents or kernel_path in dataset_path.parents:
    raise SystemExit('데이터셋과 노트북은 서로 다른 독립 폴더여야 합니다.')
if not re.fullmatch(r'[a-z0-9][a-z0-9_-]{2,49}', args.username) or not re.fullmatch(r'[a-z0-9][a-z0-9-]{2,49}', args.dataset):
    raise SystemExit('계정 이름과 데이터셋 이름을 확인하세요.')
if (args.output.exists() and any(args.output.iterdir())) or (args.kernel_output.exists() and any(args.kernel_output.iterdir())):
    raise SystemExit('기존 파일 보호를 위해 비어 있는 새 출력 폴더가 필요합니다.')
with zipfile.ZipFile(args.zip_path) as archive:
    names = archive.namelist()
    prefix = '' if 'request.json' in names else f'batch-{args.batch:02}/'
    selected = [prefix+'request.json', prefix+'reference.png']
    if len(names) != len(set(names)) or not all(name in names for name in selected):
        raise SystemExit('요청 ZIP 또는 배치 번호를 확인하세요.')
    if any(archive.getinfo(name).file_size > 10_000_000 for name in selected):
        raise SystemExit('요청 파일이 너무 큽니다.')
    request = json.loads(archive.read(selected[0]).decode('utf-8'))
    image = archive.read(selected[1])
    if not image.startswith(b'\x89PNG\r\n\x1a\n') or not isinstance(request.get('lines'), list) or not 1 <= len(request['lines']) <= 20:
        raise SystemExit('PNG 또는 요청 문장이 올바르지 않습니다.')
    if any(not isinstance(s,str) or not s.strip() or len(s)>30 for s in request['lines']):
        raise SystemExit('각 생성 문장은 1~30자여야 합니다.')
    if not isinstance(request.get('styleText'),str) or not 1 <= len(request['styleText'].strip()) <= 100:
        raise SystemExit('참조 문장을 확인하세요.')
    args.output.mkdir(parents=True, exist_ok=True)
    (args.output/'request.json').write_text(json.dumps(request,ensure_ascii=False,indent=2),encoding='utf-8')
    (args.output/'reference.png').write_bytes(image)
    (args.output/'dataset-metadata.json').write_text(json.dumps({'title':args.dataset.replace('-',' ').title(),'id':f'{args.username}/{args.dataset}','licenses':[{'name':'CC0-1.0'}]},indent=2),encoding='utf-8')
    kaggle = Path(__file__).resolve().parents[1] / 'eruku' / 'kaggle'
    notebook = json.loads((kaggle/'RE_Eruku_Kaggle.ipynb').read_text(encoding='utf-8'))
    for cell in notebook['cells']:
        cell['source'] = [line.replace('re-eruku-input', args.dataset) for line in cell['source']]
    meta = json.loads((kaggle/'kernel-metadata.example.json').read_text(encoding='utf-8'))
    meta.update(id=f'{args.username}/{args.dataset}-run', title=f'{args.dataset} run', dataset_sources=[f'{args.username}/{args.dataset}'])
    args.kernel_output.mkdir(parents=True, exist_ok=True)
    (args.kernel_output/'RE_Eruku_Kaggle.ipynb').write_text(json.dumps(notebook,ensure_ascii=False,indent=2),encoding='utf-8')
    (args.kernel_output/'kernel-metadata.json').write_text(json.dumps(meta,indent=2),encoding='utf-8')
print('준비 완료. 업로드는 수행하지 않았습니다:',args.output)
