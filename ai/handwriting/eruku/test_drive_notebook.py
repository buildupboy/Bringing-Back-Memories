import ast
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).parent


class DriveNotebookTest(unittest.TestCase):
    def test_drive_adapter_preserves_model_calls_and_manual_notebook(self):
        manual = json.loads((ROOT / 'RE_Eruku_Colab.ipynb').read_text(encoding='utf-8'))
        drive = json.loads((ROOT / 'RE_Eruku_Drive.ipynb').read_text(encoding='utf-8'))
        manual_sources = [''.join(c['source']) for c in manual['cells'] if c['cell_type'] == 'code']
        drive_sources = [''.join(c['source']) for c in drive['cells'] if c['cell_type'] == 'code']
        for source in drive_sources:
            ast.parse(source)
        model_call = next(s for s in manual_sources if 'model.generate_handwriting(' in s)
        self.assertIn(model_call, drive_sources)
        self.assertIn("MODEL_ID = 'HERIUN/eruku_korean'", '\n'.join(drive_sources))
        self.assertIn("'HERIUN/emuru_vae_korean'", '\n'.join(drive_sources))
        self.assertIn('files.upload()', '\n'.join(manual_sources))
        self.assertNotIn('files.upload()', '\n'.join(drive_sources))
        self.assertIn("workspace / 'request.zip'", '\n'.join(drive_sources))
        self.assertIn("result_dir / 're-eruku-result.png'", '\n'.join(drive_sources))
        self.assertIn('exist_ok=False', '\n'.join(drive_sources))


if __name__ == '__main__':
    unittest.main()
