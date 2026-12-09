import ast
import io
import json
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

from PIL import Image, ImageDraw


class ColabAdapterTest(unittest.TestCase):
    def test_re_archive_roundtrip(self):
        notebook = json.loads(Path(__file__).with_name('RE_DMFont_Colab.ipynb').read_text(encoding='utf-8'))
        cell = ''.join(notebook['cells'][3]['source'])
        tree = ast.parse(cell)
        bridge_source = ast.literal_eval(tree.body[1].value.args[0])
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 're_bridge.py').write_text(bridge_source, encoding='utf-8')
            sys.path.insert(0, str(root))
            sys.path.insert(0, str(Path(__file__).parent.resolve()))
            try:
                import colab_re_adapter as adapter
                image = Image.new('L', (128, 128), 255)
                ImageDraw.Draw(image).line((20, 20, 90, 90), fill=0, width=5)
                data = io.BytesIO()
                image.save(data, format='PNG')
                key = 're-handwriting-sample-00000000-0000-4000-8000-000000000001'
                request = root / 'request.zip'
                with zipfile.ZipFile(request, 'w') as z:
                    z.writestr('manifest.json', json.dumps({'version': 1, 'type': 're-dmfont-request', 'profileId': key, 'references': ['가'], 'targets': ['나']}))
                    z.writestr('images/ac00.png', data.getvalue())
                manifest, config = adapter.re_bridge.stage_official_input(request, root / 'work')
                self.assertTrue(config.exists())
                self.assertTrue((root / 'work/dataset' / manifest['profileId'] / '가.png').exists())
                output = root / 'result.zip'
                adapter.write_re_result(manifest, {'나': data.getvalue()}, output)
                with zipfile.ZipFile(output) as z:
                    result = json.loads(z.read('manifest.json'))
                    self.assertEqual(result['profileId'], key)
                    self.assertEqual(result['characters'], ['나'])
                    self.assertIn('images/b098.png', z.namelist())
                self.assertEqual(adapter.coverage_by_position(['가'], ['나'], {'가': [1, 2, 3], '나': [2, 1, 3]})['나'], [(0, 2), (1, 1)])
            finally:
                sys.path.remove(str(root))
                sys.path.remove(str(Path(__file__).parent.resolve()))


if __name__ == '__main__':
    unittest.main()
