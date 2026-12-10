import base64
import importlib.util
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('build_font', ROOT / 'build_font.py')
module = importlib.util.module_from_spec(spec); spec.loader.exec_module(module)

class FontTests(unittest.TestCase):
    def test_real_ttf_and_woff2_cmap_with_hole(self):
        import io
        image = Image.new('RGB', (80, 80), 'white'); draw = ImageDraw.Draw(image)
        draw.ellipse((10, 10, 70, 70), fill='black'); draw.ellipse((27, 27, 53, 53), fill='white')
        data = io.BytesIO(); image.save(data, format='PNG')
        glyphs = [{'label':'가', 'image':'data:image/png;base64,' + base64.b64encode(data.getvalue()).decode()}]
        with TemporaryDirectory() as directory:
            result = module.build(glyphs, directory)
            font = TTFont(Path(directory) / 'personal-font.ttf')
            self.assertEqual(font.getBestCmap()[ord('가')], 'uniAC00')
            self.assertGreaterEqual(font['glyf']['uniAC00'].numberOfContours, 2)
            font.close()
            woff = TTFont(Path(directory) / 'personal-font.woff2'); self.assertEqual(woff.getBestCmap()[ord('가')], 'uniAC00'); woff.close()
            self.assertEqual(result['characters'], '가')

    def test_rejects_duplicate_and_non_hangul(self):
        import io
        image = Image.new('RGB',(30,30),'white'); ImageDraw.Draw(image).rectangle((5,5,20,20),fill='black')
        data = io.BytesIO(); image.save(data,format='PNG'); encoded = 'data:image/png;base64,'+base64.b64encode(data.getvalue()).decode()
        for glyphs in [[{'label':'x','image':encoded}], [{'label':'가','image':encoded},{'label':'가','image':encoded}]]:
            with TemporaryDirectory() as directory, self.assertRaises(ValueError): module.build(glyphs, directory)

    def test_experimental_capacity_and_punctuation(self):
        import io
        image = Image.new('RGB', (30, 30), 'white'); ImageDraw.Draw(image).rectangle((5, 5, 20, 20), fill='black')
        data = io.BytesIO(); image.save(data, format='PNG'); encoded = 'data:image/png;base64,' + base64.b64encode(data.getvalue()).decode()
        glyphs = [{'label': chr(0xAC00 + i), 'image': encoded} for i in range(51)]
        with TemporaryDirectory() as directory:
            with self.assertRaises(ValueError): module.build(glyphs, directory)
            module.build(glyphs, directory, max_glyphs=100, include_basic_punctuation=True)
            with TTFont(Path(directory) / 'personal-font.ttf') as font:
                cmap = font.getBestCmap()
                self.assertEqual(cmap[ord('.')], 'period'); self.assertEqual(cmap[ord(',')], 'comma')
                self.assertEqual(cmap[0xAC00 + 50], f'uni{0xAC00 + 50:04X}')

if __name__ == '__main__': unittest.main()
