"""Prepare a private Kaggle batch experiment locally; never uploads anything."""
import argparse
import json
import re
import shutil
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('--username', required=True)
parser.add_argument('--reference', required=True, help='Non-personal PNG reference only')
args = parser.parse_args()
if not re.fullmatch(r'[A-Za-z0-9_-]{1,63}', args.username):
    raise SystemExit('Invalid Kaggle username')
root = Path(__file__).resolve().parent
work = root.parent.parent / 'work' / 'kaggle-eruku-test'
dataset, kernel = work / 'dataset', work / 'kernel'
dataset.mkdir(parents=True, exist_ok=True)
kernel.mkdir(parents=True, exist_ok=True)
source = Path(args.reference).resolve()
if source.suffix.lower() != '.png' or not source.is_file() or source.stat().st_size > 10 * 1024 * 1024:
    raise SystemExit('Reference must be an existing PNG of at most 10 MB')
shutil.copyfile(source, dataset / 'reference.png')
shutil.copyfile(root / 'request.example.json', dataset / 'request.json')
(dataset / 'dataset-metadata.json').write_text(json.dumps({'title': 'RE Eruku Input', 'id': f'{args.username}/re-eruku-input', 'licenses': [{'name': 'CC0-1.0'}]}, indent=2), encoding='utf-8')
shutil.copyfile(root / 'RE_Eruku_Kaggle.ipynb', kernel / 'RE_Eruku_Kaggle.ipynb')
meta = json.loads((root / 'kernel-metadata.example.json').read_text(encoding='utf-8'))
meta['id'] = f'{args.username}/re-eruku-private-test'
meta['dataset_sources'] = [f'{args.username}/re-eruku-input']
(kernel / 'kernel-metadata.json').write_text(json.dumps(meta, indent=2), encoding='utf-8')
print('Prepared only, no upload:', work)
