"""Prepare, but do not upload, the final 50-glyph private Kaggle experiment."""
import argparse
import hashlib
import json
import re
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('--plan', type=Path, required=True)
parser.add_argument('--reference', type=Path, required=True)
parser.add_argument('--output', type=Path, required=True)
parser.add_argument('--username', required=True)
args = parser.parse_args()
if not re.fullmatch(r'[a-z0-9][a-z0-9_-]{2,49}', args.username):
    raise SystemExit('Invalid username.')
plan = json.loads(args.plan.read_text(encoding='utf-8'))
image = args.reference.read_bytes()
if hashlib.sha256(image).hexdigest() != plan['reference_sha256']:
    raise SystemExit('Reference does not match the plan.')
targets = [char for batch in plan['batches'][2:] for char in batch]
if len(targets) != 50 or len(set(targets)) != 50 or any(len(c) != 1 or not '가' <= c <= '힣' for c in targets):
    raise SystemExit('Expected exactly 50 distinct remaining Hangul syllables.')
args.output.mkdir(parents=True, exist_ok=False)
dataset, kernel = args.output/'dataset', args.output/'kernel'
dataset.mkdir(); kernel.mkdir()
slug = 're-font-quality-final-50'
(dataset/'reference.png').write_bytes(image)
(dataset/'glyph-request.json').write_text(json.dumps({'styleText':plan['style_text'],'glyphs':targets},ensure_ascii=False,indent=2),encoding='utf-8')
(dataset/'dataset-metadata.json').write_text(json.dumps({'title':'RE Font Quality Final 50','id':f'{args.username}/{slug}','licenses':[{'name':'CC0-1.0'}]},indent=2),encoding='utf-8')
kaggle = Path(__file__).resolve().parents[1]/'eruku'/'kaggle'
notebook = json.loads((kaggle/'RE_Eruku_Kaggle.ipynb').read_text(encoding='utf-8'))
source = Path(__file__).with_name('run_glyph_batch.py').read_text(encoding='utf-8')
code = 'from pathlib import Path\nscript = Path("/kaggle/temp/re-glyph-run.py")\nscript.write_text(' + repr(source) + ', encoding="utf-8")\nsubprocess.run([python312, str(script)], check=True)\n'
notebook['cells'][2]['source'] = code.splitlines(keepends=True)
notebook['cells'][0]['source'] = ['# RE personal font: 50 individually generated glyphs\n', 'Private non-commercial experiment only.\n']
(kernel/'RE_Eruku_Glyphs.ipynb').write_text(json.dumps(notebook,ensure_ascii=False,indent=2),encoding='utf-8')
meta = json.loads((kaggle/'kernel-metadata.example.json').read_text(encoding='utf-8'))
meta.update(id=f'{args.username}/{slug}-run',title=f'{slug} run',code_file='RE_Eruku_Glyphs.ipynb',dataset_sources=[f'{args.username}/{slug}'])
(kernel/'kernel-metadata.json').write_text(json.dumps(meta,indent=2),encoding='utf-8')
print('Prepared 50 glyphs locally. No upload or execution was performed.')
