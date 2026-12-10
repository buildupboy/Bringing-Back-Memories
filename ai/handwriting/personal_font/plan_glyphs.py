"""Prepare a local-only inventory of missing glyphs per exact reference image."""
import argparse
import hashlib
import json
from pathlib import Path
from PIL import Image
from inspect_existing import SENTENCES, TARGET

parser = argparse.ArgumentParser()
parser.add_argument('--reference', type=Path, required=True)
parser.add_argument('--style-text', required=True)
parser.add_argument('--existing', type=Path, help='JSON manifest of verified PNG file paths and matching reference digest')
parser.add_argument('--output', type=Path, required=True)
args = parser.parse_args()
if not args.style_text.strip(): parser.error('style text is required')
digest = hashlib.sha256(args.reference.read_bytes()).hexdigest()
letters = ''.join(dict.fromkeys(TARGET + ''.join(SENTENCES)))
letters = ''.join(c for c in letters if '가' <= c <= '힣')
existing = {}
if args.existing:
    manifest = json.loads(args.existing.read_text(encoding='utf-8-sig'))
    if manifest.get('reference_sha256') != digest or manifest.get('style_text') != args.style_text:
        raise SystemExit('Reference image or transcription differs; glyphs cannot safely be reused.')
    for label, file in manifest.get('glyphs', {}).items():
        path = Path(file)
        if len(label) == 1 and '가' <= label <= '힣' and path.is_file():
            try:
                with Image.open(path) as image:
                    if image.format != 'PNG': continue
                    image.verify()
                existing[label] = str(path)
            except (OSError, ValueError):
                continue
missing = [c for c in letters if c not in existing]
result = {'reference_sha256':digest,'style_text':args.style_text,'existing_png':existing,'missing':missing,'batches':[missing[i:i+20] for i in range(0,len(missing),20)],'note':'PNG existence does not establish glyph correctness; inspect each output.'}
with args.output.open('x', encoding='utf-8') as out: json.dump(result, out, ensure_ascii=False, indent=2)
print(f'Targets: {len(letters)}, existing: {len(existing)}, missing: {len(missing)}, batches: {len(result["batches"])}')
