import unittest
import io
from PIL import Image, ImageDraw
from original_dmfont import check_coverage, validate_png


class CoverageTest(unittest.TestCase):
    def test_checks_positions_separately(self):
        data = {'가': (0, 0, 0), '나': (2, 3, 4), '다': (2, 0, 4)}
        self.assertEqual(check_coverage(['가', '나'], ['다'], data.__getitem__)['다'], [])
        self.assertEqual(check_coverage(['가'], ['다'], data.__getitem__)['다'], [(0, 2), (2, 4)])

    def test_missing_input(self):
        with self.assertRaises(ValueError):
            check_coverage([], ['가'], lambda c: (0, 0, 0))

    def test_png_integrity_dimensions_and_flat_output(self):
        image = Image.new('L', (128, 128), 255)
        data = io.BytesIO(); image.save(data, format='PNG')
        with self.assertRaises(ValueError):
            validate_png(data.getvalue())
        ImageDraw.Draw(image).line((10, 10, 90, 90), fill=0, width=4)
        data = io.BytesIO(); image.save(data, format='PNG')
        validate_png(data.getvalue())
        with self.assertRaises(Exception):
            validate_png(data.getvalue()[:30])
        data = io.BytesIO(); image.resize((64, 64)).save(data, format='PNG')
        with self.assertRaises(ValueError):
            validate_png(data.getvalue())


if __name__ == '__main__':
    unittest.main()
