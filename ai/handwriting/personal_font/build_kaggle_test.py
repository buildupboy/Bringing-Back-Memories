"""Make a local test font only from visually confirmed Kaggle syllable outputs."""
import base64
from pathlib import Path
from build_font import build

work = Path(__file__).resolve().parents[1] / 'work' / 'font-lab-kaggle'
source = work / 'output-v1' / 're-eruku-results'
output = work / 'font-v1'; output.mkdir(parents=True, exist_ok=True)
glyphs = [{'label': label, 'image': 'data:image/png;base64,' + base64.b64encode((source / f'line-{i:02}.png').read_bytes()).decode()} for i, label in enumerate('가나다라마', 1)]
result = build(glyphs, output)
print('TTF/WOFF2 created; supported characters:', result['characters'])
