import ast
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent


class NotebookTests(unittest.TestCase):
    def test_notebook_cells_are_python_and_embed_current_script(self):
        notebook = json.loads((ROOT / 'RE_Eruku_Kaggle.ipynb').read_text(encoding='utf-8'))
        self.assertEqual(notebook['nbformat'], 4)
        source = '\n'.join(''.join(cell['source']) for cell in notebook['cells'] if cell['cell_type'] == 'code')
        for cell in notebook['cells']:
            if cell['cell_type'] == 'code':
                ast.parse(''.join(cell['source']))
        self.assertIn(repr((ROOT / 'run_eruku.py').read_text(encoding='utf-8')), source)

    def test_metadata_is_private_and_uses_gpu(self):
        metadata = json.loads((ROOT / 'kernel-metadata.example.json').read_text(encoding='utf-8'))
        self.assertEqual(metadata['is_private'], 'true')
        self.assertEqual(metadata['enable_gpu'], 'true')
        self.assertEqual(metadata['machine_shape'], 'NvidiaTeslaT4')


if __name__ == '__main__':
    unittest.main()
