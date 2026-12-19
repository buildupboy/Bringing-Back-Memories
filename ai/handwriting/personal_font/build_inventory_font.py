"""Build a versioned local draft or approved-only font from an inventory."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
from build_font import build

parser = argparse.ArgumentParser()
parser.add_argument('--inventory', type=Path, required=True)
parser.add_argument('--output', type=Path, required=True)
parser.add_argument('--mode', choices=['draft','approved'], required=True)
args = parser.parse_args()
data = json.loads(args.inventory.read_text(encoding='utf-8-sig'))
allowed = {'APPROVED'} if args.mode == 'approved' else {'GENERATED','APPROVED','NEEDS_REVIEW','NEEDS_REGENERATION'}
entries = []; states = {}
for char, item in data['glyphs'].items():
    if item['status'] not in allowed or not item.get('image'): continue
    raw = Path(item['image']).read_bytes()
    if hashlib.sha256(raw).hexdigest() != item.get('sha256'): raise SystemExit(f'Glyph changed: {char}')
    entries.append({'label':char, 'image':'data:image/png;base64,'+base64.b64encode(raw).decode('ascii')})
    states[char] = item['status']
if not entries: raise SystemExit('No eligible glyphs.')
args.output.mkdir(parents=True,exist_ok=False)
result = build(entries,args.output,max_glyphs=2350,include_basic_punctuation=True)
(args.output/'font-metadata.json').write_text(json.dumps({'mode':args.mode,'glyph_count':len(entries),'glyph_statuses':states,'characters':result['characters'],'reference_sha256':data['reference_sha256'],'punctuation':'generic geometric shapes'},ensure_ascii=False,indent=2),encoding='utf-8')
print(f'{args.mode}: {len(entries)} glyphs; punctuation is generic.')
