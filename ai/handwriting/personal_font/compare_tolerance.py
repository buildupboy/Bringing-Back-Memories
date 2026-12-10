"""Rebuild a separate experimental version from real PNGs without changing production defaults."""
import argparse
import base64
from pathlib import Path
from build_font import build

parser = argparse.ArgumentParser()
parser.add_argument('--images', type=Path, required=True)
parser.add_argument('--output', type=Path, required=True)
parser.add_argument('--labels', default='가나다라마')
parser.add_argument('--tolerance', type=float, default=0.2)
args = parser.parse_args()
if not 0 <= args.tolerance <= 2: parser.error('tolerance must be between 0 and 2')
glyphs = [{'label': c, 'image': 'data:image/png;base64,' + base64.b64encode((args.images / f'line-{i:02}.png').read_bytes()).decode()} for i, c in enumerate(args.labels, 1)]
args.output.mkdir(parents=True, exist_ok=False)
build(glyphs, args.output, contour_tolerance=args.tolerance)
