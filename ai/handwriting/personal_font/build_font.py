"""Build experimental TrueType outlines from explicitly labelled PNG glyphs."""
import base64
import io
import json
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

import cv2
import numpy as np
from PIL import Image, ImageOps
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

MAX_GLYPHS = 50

def glyph_from_png(raw, contour_tolerance=0.6):
    if len(raw) > 2_000_000:
        raise ValueError('이미지 크기는 2MB 이하여야 합니다.')
    with Image.open(io.BytesIO(raw)) as image:
        if image.format != 'PNG' or image.width * image.height > 4_000_000 or min(image.size) < 4:
            raise ValueError('유효한 PNG 글자 이미지를 선택해 주세요.')
        rgba = ImageOps.exif_transpose(image).convert('RGBA')
        bg = Image.new('RGBA', rgba.size, 'white'); bg.alpha_composite(rgba)
        gray = np.asarray(bg.convert('L'))
    _, binary = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY_INV | cv2.THRESH_OTSU)
    contours, hierarchy = cv2.findContours(binary, cv2.RETR_TREE, cv2.CHAIN_APPROX_SIMPLE)
    if hierarchy is None:
        raise ValueError('글씨 획이 없는 이미지입니다.')
    valid = [c for c in contours if abs(cv2.contourArea(c)) >= 2]
    if not valid:
        raise ValueError('글씨 획을 찾지 못했습니다.')
    x, y, w, h = cv2.boundingRect(np.concatenate(valid))
    scale = min(740 / h, 820 / w)
    pen = TTGlyphPen(None)
    for index, contour in enumerate(contours):
        if abs(cv2.contourArea(contour)) < 2:
            continue
        approx = cv2.approxPolyDP(contour, contour_tolerance, True).reshape(-1, 2)
        if len(approx) < 3:
            continue
        depth = 0; parent = hierarchy[0][index][3]
        while parent >= 0:
            depth += 1; parent = hierarchy[0][parent][3]
        points = [(round(90 + (px - x) * scale), round(120 + (y + h - py) * scale)) for px, py in approx]
        area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(points, points[1:] + points[:1]))
        if (depth % 2 == 0 and area > 0) or (depth % 2 == 1 and area < 0):
            points.reverse()
        pen.moveTo(points[0])
        for point in points[1:]: pen.lineTo(point)
        pen.closePath()
    return pen.glyph(), max(300, min(1000, round(w * scale + 180)))

def build(glyphs, output, contour_tolerance=0.6, max_glyphs=MAX_GLYPHS, include_basic_punctuation=False):
    if not isinstance(glyphs, list) or not 1 <= len(glyphs) <= max_glyphs:
        raise ValueError(f'1~{max_glyphs}개의 글자 이미지가 필요합니다.')
    shapes = {'.notdef': TTGlyphPen(None).glyph(), 'space': TTGlyphPen(None).glyph()}
    metrics = {'.notdef': (600, 0), 'space': (350, 0)}; cmap = {32: 'space'}
    if include_basic_punctuation:
        # Explicitly generic geometric punctuation, not inferred handwriting.
        for char, name, points in [('.', 'period', [(95, 100), (155, 100), (155, 160), (95, 160)]),
                                   (',', 'comma', [(90, 60), (125, 155), (175, 155), (160, 95), (115, 35)])]:
            pen = TTGlyphPen(None); pen.moveTo(points[0])
            for point in points[1:]: pen.lineTo(point)
            pen.closePath(); shapes[name] = pen.glyph(); metrics[name] = (270, 0); cmap[ord(char)] = name
    for entry in glyphs:
        label = entry.get('label', '')
        if len(label) != 1 or not ('가' <= label <= '힣') or ord(label) in cmap:
            raise ValueError('중복 없는 완성형 한글 한 글자씩 지정해 주세요.')
        payload = entry.get('image', '')
        if not payload.startswith('data:image/png;base64,'):
            raise ValueError('PNG 이미지가 필요합니다.')
        raw = base64.b64decode(payload.split(',', 1)[1], validate=True)
        name = f'uni{ord(label):04X}'
        glyph, advance = glyph_from_png(raw, contour_tolerance); shapes[name] = glyph; metrics[name] = (advance, 0); cmap[ord(label)] = name
    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(list(shapes)); fb.setupCharacterMap(cmap); fb.setupGlyf(shapes); fb.setupHorizontalMetrics(metrics)
    fb.setupHorizontalHeader(ascent=900, descent=-200)
    fb.setupNameTable({'familyName':'RE Personal Font Lab','styleName':'Regular','uniqueFontIdentifier':'RE-Personal-Font-Lab','fullName':'RE Personal Font Lab','psName':'REPersonalFontLab-Regular','version':'Version 0.1'})
    fb.setupOS2(sTypoAscender=900,sTypoDescender=-200,usWinAscent=900,usWinDescent=200)
    fb.setupPost(); fb.setupMaxp()
    ttf = Path(output) / 'personal-font.ttf'; woff = Path(output) / 'personal-font.woff2'
    fb.save(ttf)
    font = TTFont(ttf); font.flavor = 'woff2'; font.save(woff); font.close()
    return {'ttf':base64.b64encode(ttf.read_bytes()).decode(), 'woff2':base64.b64encode(woff.read_bytes()).decode(), 'characters': ''.join(chr(x) for x in cmap if x != 32)}

if __name__ == '__main__':
    try:
        sys.stdin.reconfigure(encoding='utf-8')
        sys.stdout.reconfigure(encoding='utf-8')
        request = json.load(sys.stdin)
        with TemporaryDirectory(prefix='re-font-') as directory:
            result = build(request.get('glyphs'), directory)
        print(json.dumps({'success': True, **result}, ensure_ascii=False))
    except Exception as error:
        print(json.dumps({'success': False, 'error': str(error)}, ensure_ascii=False))
        sys.exit(1)
