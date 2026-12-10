"""Prepare one missing-glyph batch locally; uploading/running requires the Kaggle CLI."""
import argparse
import hashlib
import json
import zipfile
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('--plan', type=Path, required=True)
parser.add_argument('--reference', type=Path, required=True)
parser.add_argument('--batch', type=int, default=1)
parser.add_argument('--output', type=Path, required=True)
args = parser.parse_args()
plan = json.loads(args.plan.read_text(encoding='utf-8'))
image = args.reference.read_bytes()
if hashlib.sha256(image).hexdigest() != plan['reference_sha256']:
    raise SystemExit('Reference does not match the plan')
if not 1 <= args.batch <= len(plan['batches']):
    raise SystemExit('Invalid batch')
lines = plan['batches'][args.batch - 1]
if not 1 <= len(lines) <= 20 or any(len(c) != 1 or not '가' <= c <= '힣' for c in lines):
    raise SystemExit('Invalid glyph list')
request = json.dumps({'styleText':plan['style_text'], 'lines':lines}, ensure_ascii=False, indent=2).encode('utf-8')
with args.output.open('xb') as file:
    with zipfile.ZipFile(file, 'w', zipfile.ZIP_DEFLATED) as archive:
        archive.writestr('request.json', request)
        archive.writestr('reference.png', image)
print(f'Prepared {len(lines)} missing glyphs; no data uploaded.')
