"""Measure real glyph PNGs against their TrueType renderings; never infer semantic correctness."""
import argparse
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps
from fontTools.ttLib import TTFont

SIZE = 256
LABELS = '가나다라마바사아자차강달밤별행복한글꽃꿈읽앉닮삶값없많않넓흙괜왜워웨위의귀돼뫼과꽉뛴뺨쫓쌓뚫뀐훑읊젊'

def mask(image):
    gray = np.asarray(image.convert('L'))
    _, ink = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY_INV | cv2.THRESH_OTSU)
    coords = cv2.findNonZero(ink)
    if coords is None:
        raise ValueError('Image has no visible ink')
    x, y, w, h = cv2.boundingRect(coords)
    crop = Image.fromarray(ink[y:y+h, x:x+w])
    scale = min(220 / w, 220 / h)
    crop = crop.resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.Resampling.NEAREST)
    canvas = Image.new('L', (SIZE, SIZE)); canvas.paste(crop, ((SIZE-crop.width)//2, (SIZE-crop.height)//2))
    return np.asarray(canvas) > 127

def topology(a):
    n, _ = cv2.connectedComponents(a.astype('uint8'), connectivity=8)
    _, hierarchy = cv2.findContours(a.astype('uint8'), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    holes = sum(1 for h in hierarchy[0] if h[3] >= 0) if hierarchy is not None else 0
    return n-1, holes

def main():
    parser = argparse.ArgumentParser(); parser.add_argument('--font', type=Path, required=True); parser.add_argument('--images', type=Path, required=True); parser.add_argument('--output', type=Path, required=True); parser.add_argument('--labels', default='가나다라마')
    args = parser.parse_args(); args.output.mkdir(parents=True, exist_ok=False)
    font = TTFont(args.font); cmap = font.getBestCmap(); renderfont = ImageFont.truetype(str(args.font), 200)
    metrics = []; tiles = []
    for index, char in enumerate(args.labels, 1):
        path = args.images / f'line-{index:02}.png'
        if not path.exists() or ord(char) not in cmap: continue
        original = Image.open(path).convert('RGB'); rendered = Image.new('RGB', (400,400), 'white'); ImageDraw.Draw(rendered).text((30, 30), char, font=renderfont, fill='black')
        a, b = mask(original), mask(rendered); union = np.logical_or(a,b).sum(); intersection = np.logical_and(a,b).sum()
        ca, ha = topology(a); cb, hb = topology(b); glyph = font['glyf'][cmap[ord(char)]]
        points = len(glyph.coordinates) if glyph.numberOfContours > 0 else 0
        metrics.append({'character':char,'source':str(path),'iou':round(float(intersection/union),4),'area_change_percent':round((int(b.sum())-int(a.sum()))/int(a.sum())*100,2),'source_components':ca,'font_components':cb,'source_holes':ha,'font_holes':hb,'vector_points':points,'semantic_accuracy':'NOT TESTED'})
        tile = Image.new('RGB',(512,280),'white'); tile.paste(ImageOps.invert(Image.fromarray(a.astype('uint8')*255)).convert('RGB'),(0,24)); tile.paste(ImageOps.invert(Image.fromarray(b.astype('uint8')*255)).convert('RGB'),(256,24)); ImageDraw.Draw(tile).text((8,4),f'{index}: PNG / TTF',fill='black'); tiles.append(tile)
    if not metrics: raise ValueError('No matching glyph images and font mappings')
    sheet = Image.new('RGB',(512,280*len(tiles)),'white')
    for index, tile in enumerate(tiles): sheet.paste(tile,(0,index*280))
    sheet.save(args.output/'png-vs-ttf.png')
    result={'conditions':'Otsu threshold; each foreground bounding box independently centered and resized preserving aspect ratio to fit 220x220; 8-connected components. Alignment conceals placement/scale differences.','results':metrics,'complex_50':[{'character':c,'status':'NOT TESTED'} for c in LABELS],'note':'IoU is a rasterization diagnostic, not handwriting similarity or correctness.'}
    (args.output/'metrics.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8'); font.close()
    print(json.dumps(metrics,ensure_ascii=False))

if __name__ == '__main__': main()
