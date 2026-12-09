"""Input and output checks shared by the experimental Space and local tests."""
import unicodedata
from PIL import Image, ImageOps

MAX_PIXELS = 16_000_000
Image.MAX_IMAGE_PIXELS = MAX_PIXELS

def text(value, limit, label):
    value = unicodedata.normalize('NFC', value or '').strip()
    if not value or len(value) > limit or '\n' in value or '\r' in value:
        raise ValueError(f'{label}은 한 줄로 {limit}자 이내로 입력해 주세요.')
    return value

def reference(image):
    if not isinstance(image, Image.Image):
        raise ValueError('PNG 또는 JPEG 손글씨 이미지를 선택해 주세요.')
    if image.width < 8 or image.height < 8 or image.width * image.height > MAX_PIXELS:
        raise ValueError('이미지 크기가 허용 범위를 벗어났습니다.')
    image = ImageOps.exif_transpose(image)
    if 'A' in image.getbands():
        rgba = image.convert('RGBA')
        image = Image.alpha_composite(Image.new('RGBA', rgba.size, 'white'), rgba)
    return image.convert('RGB')

def output(image):
    if not isinstance(image, Image.Image) or image.width < 2 or image.height < 2 or image.width * image.height > MAX_PIXELS:
        raise ValueError('모델이 유효하지 않은 이미지를 반환했습니다.')
    if image.convert('L').getextrema()[0] >= 245:
        raise ValueError('생성된 이미지가 비어 있습니다.')
    return image
