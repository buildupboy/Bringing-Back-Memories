"""Prepare a separate private personal-font test; no upload is performed."""
import json
import argparse
import re
import shutil
from pathlib import Path

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--username', required=True)
parser.add_argument('--output', type=Path, required=True)
args = parser.parse_args()
if not re.fullmatch(r'[a-z0-9][a-z0-9_-]{2,49}', args.username):
    raise SystemExit('Kaggle 사용자 이름을 확인하세요.')
kaggle = root / 'eruku' / 'kaggle'
work = args.output
if work.exists() and any(work.iterdir()):
    raise SystemExit('기존 데이터를 보존하려면 비어 있는 새 작업 폴더를 지정해 주세요.')
dataset, kernel = work / 'dataset', work / 'kernel'
dataset.mkdir(parents=True, exist_ok=True); kernel.mkdir(parents=True, exist_ok=True)
reference = root / 'work' / 'public-eruku-probe' / 'synthetic_line_2.png'
shutil.copyfile(reference, dataset / 'reference.png')
(dataset / 'request.json').write_text(json.dumps({'styleText':'오늘도 웃음 가득한 하루를 보내세요','lines':['가','나','다','라','마']},ensure_ascii=False,indent=2),encoding='utf-8')
(dataset / 'dataset-metadata.json').write_text(json.dumps({'title':'RE Font Lab Input','id':f'{args.username}/re-font-lab-input','licenses':[{'name':'CC0-1.0'}]},indent=2),encoding='utf-8')
nb = json.loads((kaggle / 'RE_Eruku_Kaggle.ipynb').read_text(encoding='utf-8'))
for cell in nb['cells']:
    cell['source'] = [s.replace('re-eruku-input', 're-font-lab-input') for s in cell['source']]
(kernel / 'RE_Eruku_Font_Lab.ipynb').write_text(json.dumps(nb,ensure_ascii=False,indent=2),encoding='utf-8')
meta = json.loads((kaggle / 'kernel-metadata.example.json').read_text(encoding='utf-8'))
meta.update(id=f'{args.username}/re-font-lab-test',title='RE Font Lab Test',code_file='RE_Eruku_Font_Lab.ipynb',dataset_sources=[f'{args.username}/re-font-lab-input'])
(kernel / 'kernel-metadata.json').write_text(json.dumps(meta,indent=2),encoding='utf-8')
print('Prepared private test under',work)
