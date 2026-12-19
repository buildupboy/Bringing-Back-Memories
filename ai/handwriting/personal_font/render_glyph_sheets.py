"""Create labelled contact sheets from generated inventory PNGs."""
import argparse
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

parser = argparse.ArgumentParser()
parser.add_argument('--inventory', type=Path, required=True)
parser.add_argument('--output', type=Path, required=True)
parser.add_argument('--font', type=Path, required=True, help='Korean font used only for labels')
args = parser.parse_args()
data = json.loads(args.inventory.read_text(encoding='utf-8-sig'))
glyphs = [(c, item) for c,item in data['glyphs'].items() if item.get('image') and item['status'] in ('GENERATED','APPROVED','NEEDS_REVIEW','NEEDS_REGENERATION')]
if not glyphs: raise SystemExit('No generated images.')
args.output.mkdir(parents=True, exist_ok=False)
font = ImageFont.truetype(str(args.font), 22)
for start in range(0, len(glyphs), 100):
    group = glyphs[start:start+100]
    sheet = Image.new('RGB', (1200, ((len(group)+9)//10)*125), 'white'); draw = ImageDraw.Draw(sheet)
    for i,(char,item) in enumerate(group):
        x,y=(i%10)*120,(i//10)*125
        draw.text((x+5,y+2),char,font=font,fill='black')
        with Image.open(item['image']) as image:
            image = image.convert('RGB'); image.thumbnail((108,90),Image.Resampling.LANCZOS)
            sheet.paste(image,(x+5,y+31))
    sheet.save(args.output/f'glyphs-{start+1:04d}-{start+len(group):04d}.png')
print(f'{len(glyphs)} glyphs; labels use the specified system font.')
