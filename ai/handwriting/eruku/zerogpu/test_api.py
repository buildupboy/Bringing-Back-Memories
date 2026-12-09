"""Local validation tests, or an explicit real-Space client probe.

python test_api.py
python test_api.py --space USER/SPACE --image non_private.png --style-text TEXT --output-dir outputs
"""
import argparse
import shutil
import sys
import time
import unittest
from pathlib import Path
from PIL import Image
from validation import reference, text, output

class ValidationTests(unittest.TestCase):
    def test_reference_and_transparency(self):
        self.assertEqual(reference(Image.new('RGBA', (20, 10), (0, 0, 0, 0))).getpixel((0, 0)), (255, 255, 255))
    def test_missing_and_small_reference(self):
        for image in (None, Image.new('RGB', (2, 2))):
            with self.assertRaises(ValueError): reference(image)
    def test_text(self):
        self.assertEqual(text('  사랑해  ', 30, '문장'), '사랑해')
        for value in ('', '가\n나', '가' * 31):
            with self.assertRaises(ValueError): text(value, 30, '문장')
    def test_output(self):
        with self.assertRaises(ValueError): output(Image.new('RGB', (10, 10), 'white'))
        self.assertEqual(output(Image.new('RGB', (10, 10), 'black')).size, (10, 10))

def probe(args):
    from gradio_client import Client, handle_file
    # The client reads HF_TOKEN from the environment; never print it.
    client = Client(args.space, hf_token=__import__('os').environ.get('HF_TOKEN'))
    dest = Path(args.output_dir)
    dest.mkdir(parents=True, exist_ok=True)
    for index in range(1, 3):
        start = time.monotonic()
        result = client.predict(handle_file(args.image), args.style_text, '안녕하세요', api_name='/generate')
        elapsed = time.monotonic() - start
        with Image.open(result) as image:
            image.verify()
            if image.format != 'PNG': raise ValueError('API did not return a PNG')
        target = dest / f'eruku_real_{index}.png'
        if target.exists(): raise FileExistsError(target)
        shutil.copyfile(result, target)
        print(f'run={index} total_seconds={elapsed:.2f} result={target}')
    print('Wall time includes queue and upload; GPU time and quota must be checked separately.')

if __name__ == '__main__':
    if len(sys.argv) == 1:
        unittest.main()
    else:
        parser = argparse.ArgumentParser()
        parser.add_argument('--space', required=True)
        parser.add_argument('--image', required=True)
        parser.add_argument('--style-text', required=True)
        parser.add_argument('--output-dir', default='outputs')
        probe(parser.parse_args())
