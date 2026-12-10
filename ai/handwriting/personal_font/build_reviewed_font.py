"""Build a local experimental font only from explicitly reviewed glyph images."""
import argparse
import base64
import json
from pathlib import Path
from build_font import build

parser = argparse.ArgumentParser()
parser.add_argument('--manifest', type=Path, required=True, help='JSON: glyphs maps labels to paths; reviewed contains explicitly approved labels')
parser.add_argument('--output', type=Path, required=True, help='new directory; existing files are never overwritten')
args = parser.parse_args()
data = json.loads(args.manifest.read_text(encoding='utf-8-sig'))
glyphs = data.get('glyphs', {})
reviewed = data.get('reviewed', [])
if not isinstance(glyphs, dict) or not isinstance(reviewed, list) or not glyphs or set(glyphs) != set(reviewed) or len(reviewed) != len(set(reviewed)):
    raise SystemExit('Every glyph must be explicitly reviewed exactly once.')
if len(glyphs) > 100:
    raise SystemExit('This experiment is limited to 100 glyphs.')
entries = []
for char, path in glyphs.items():
    raw = Path(path).read_bytes()
    entries.append({'label': char, 'image':'data:image/png;base64,' + base64.b64encode(raw).decode('ascii')})
args.output.mkdir(parents=True, exist_ok=False)
result = build(entries, args.output, max_glyphs=100, include_basic_punctuation=True)
(args.output / 'font-metadata.json').write_text(json.dumps({'characters': result['characters'], 'basic_punctuation': 'generic geometric comma and period; not generated from handwriting', 'source_manifest': str(args.manifest)}, ensure_ascii=False, indent=2), encoding='utf-8')
print('Font built from reviewed inputs; comma and period are generic shapes.')
