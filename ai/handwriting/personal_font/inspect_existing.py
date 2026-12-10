"""Inspect existing model output without producing or claiming new AI results."""
import argparse
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps
from fontTools.ttLib import TTFont

SENTENCES = ['사랑하는 너에게', '오늘도 좋은 하루 보내', '언제나 행복하길 바라', '괜찮아, 잘하고 있어.', '힘든 일이 있어도 걱정하지 마.', '항상 건강하고 행복하길 바라.', '우리가 함께했던 모든 순간을 기억할게.']
TARGET = '가나다라마바사아자차강달밤별행복한글꽃꿈읽앉닮삶값없많않넓흙괜왜워웨위의귀돼뫼과꽉뛴뺨쫓쌓뚫뀐훑읊젊'

def main():
    p = argparse.ArgumentParser(); p.add_argument('--image', type=Path, required=True); p.add_argument('--font', type=Path, required=True); p.add_argument('--output', type=Path, required=True); args = p.parse_args()
    args.output.mkdir(parents=True, exist_ok=False)
    source = Image.open(args.image).convert('RGB'); gray = np.asarray(source.convert('L'))
    threshold, binary = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY_INV | cv2.THRESH_OTSU)
    contours, _ = cv2.findContours(binary, cv2.RETR_TREE, cv2.CHAIN_APPROX_SIMPLE)
    cleaned = np.zeros_like(binary); removed = np.zeros_like(binary)
    # Draw outlines only: preserves holes, unlike filling contours independently.
    for c in contours:
        if abs(cv2.contourArea(c)) < 2: cv2.drawContours(removed, [c], -1, 255, -1)
    cleaned[:] = binary; cleaned[removed > 0] = 0
    n, _, stats, _ = cv2.connectedComponentsWithStats(binary, connectivity=8)
    n2, _, _, _ = cv2.connectedComponentsWithStats(cleaned, connectivity=8)
    render = Image.new('RGB', (400, 400), 'white'); ImageDraw.Draw(render).text((30, 30), '다', font=ImageFont.truetype(str(args.font), 200), fill='black')
    outline = source.copy(); overlay = np.asarray(outline).copy(); cv2.drawContours(overlay, contours, -1, (255, 0, 0), 1); outline = Image.fromarray(overlay)
    images = [source, ImageOps.invert(Image.fromarray(binary)).convert('RGB'), ImageOps.invert(Image.fromarray(cleaned)).convert('RGB'), outline, render]
    panel = Image.new('RGB', (300 * len(images), 340), 'white'); draw = ImageDraw.Draw(panel)
    for i, (title, img) in enumerate(zip(['PNG', 'Otsu binary', 'area < 2 removed', 'contours', 'TTF'], images)):
        draw.text((i*300+8, 5), title, fill='black'); img.thumbnail((280, 300), Image.Resampling.NEAREST); panel.paste(img, (i*300+10, 30))
    panel.save(args.output/'da-stages.png')
    font = TTFont(args.font); cmap = font.getBestCmap(); supported = ''.join(chr(k) for k in cmap if 0xAC00 <= k <= 0xD7A3)
    needed = ''.join(dict.fromkeys(c for s in SENTENCES for c in s if '가' <= c <= '힣'))
    data = {'otsu_threshold': threshold, 'connected_components_before': n-1, 'connected_components_after_contour_filter_approximation': n2-1, 'components': [{'x':int(x),'y':int(y),'width':int(w),'height':int(h),'pixels':int(area)} for x,y,w,h,area in stats[1:]], 'contours': [{'area':float(cv2.contourArea(c)), 'bbox':list(map(int,cv2.boundingRect(c))), 'discarded_by_builder':abs(cv2.contourArea(c))<2} for c in contours], 'note':'Contour area filter visualization is diagnostic; classification as stroke/noise requires human review.', 'supported':supported, 'sentence_unique_syllables':needed, 'missing_syllables':''.join(c for c in needed if ord(c) not in cmap), 'unsupported_punctuation':''.join(dict.fromkeys(c for s in SENTENCES for c in s if not c.isspace() and not ('가' <= c <= '힣') and ord(c) not in cmap)), 'complex_targets':[{'character':c,'font_present':ord(c) in cmap,'generated_correctness':'NOT TESTED'} for c in TARGET]}
    (args.output/'inspection.json').write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf-8'); font.close(); print(json.dumps(data,ensure_ascii=False))

if __name__ == '__main__': main()
