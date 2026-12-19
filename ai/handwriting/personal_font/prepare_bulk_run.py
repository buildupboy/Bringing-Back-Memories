"""Prepare a private, local-only Kaggle batch from an inventory plan."""
import argparse
import hashlib
import json
import re
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('--request',type=Path,required=True); parser.add_argument('--reference',type=Path,required=True)
parser.add_argument('--output',type=Path,required=True); parser.add_argument('--username',required=True); parser.add_argument('--slug',required=True)
args=parser.parse_args()
if not re.fullmatch(r'[a-z0-9][a-z0-9_-]{2,49}',args.username) or not re.fullmatch(r'[a-z0-9][a-z0-9-]{2,40}',args.slug): raise SystemExit('Invalid user or slug.')
request=json.loads(args.request.read_text(encoding='utf-8-sig')); image=args.reference.read_bytes(); chars=request.get('glyphs')
if hashlib.sha256(image).hexdigest()!=request.get('reference_sha256'): raise SystemExit('Reference mismatch.')
if not isinstance(chars,list) or not 1<=len(chars)<=500 or any(not isinstance(c,str) or len(c)!=1 or not '가'<=c<='힣' for c in chars) or len(set(chars))!=len(chars): raise SystemExit('Expected 1–500 unique Hangul syllables.')
args.output.mkdir(parents=True,exist_ok=False); dataset=args.output/'dataset'; kernel=args.output/'kernel'; dataset.mkdir(); kernel.mkdir()
(dataset/'reference.png').write_bytes(image)
(dataset/'glyph-request.json').write_text(json.dumps(request,ensure_ascii=False,indent=2),encoding='utf-8')
(dataset/'dataset-metadata.json').write_text(json.dumps({'title':args.slug.replace('-',' ').title(),'id':f'{args.username}/{args.slug}','licenses':[{'name':'CC0-1.0'}]},indent=2),encoding='utf-8')
kaggle=Path(__file__).resolve().parents[1]/'eruku'/'kaggle'
notebook=json.loads((kaggle/'RE_Eruku_Kaggle.ipynb').read_text(encoding='utf-8'))
source=Path(__file__).with_name('run_glyph_batch.py').read_text(encoding='utf-8')
code='from pathlib import Path\nscript = Path("/kaggle/temp/re-glyph-run.py")\nscript.write_text('+repr(source)+', encoding="utf-8")\nsubprocess.run([python312, str(script)], check=True)\n'
notebook['cells'][2]['source']=code.splitlines(keepends=True)
notebook['cells'][0]['source']=['# RE personal font: individual glyph batch\n','Private non-commercial experiment only.\n']
(kernel/'RE_Eruku_Glyphs.ipynb').write_text(json.dumps(notebook,ensure_ascii=False,indent=2),encoding='utf-8')
meta=json.loads((kaggle/'kernel-metadata.example.json').read_text(encoding='utf-8'))
meta.update(id=f'{args.username}/{args.slug}-run',title=f'{args.slug} run',code_file='RE_Eruku_Glyphs.ipynb',dataset_sources=[f'{args.username}/{args.slug}'])
(kernel/'kernel-metadata.json').write_text(json.dumps(meta,indent=2),encoding='utf-8')
print(f'Prepared {len(chars)} glyphs locally; nothing uploaded.')
