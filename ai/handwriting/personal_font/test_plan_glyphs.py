import hashlib
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from PIL import Image

SCRIPT = Path(__file__).with_name('plan_glyphs.py')

class PlanTests(unittest.TestCase):
    def test_reuse_is_scoped_to_reference_and_text(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp); ref = root / 'reference.png'; ref.write_bytes(b'reference')
            glyph = root / 'glyph.png'; Image.new('RGB', (8, 8), 'white').save(glyph)
            manifest = root / 'manifest.json'; manifest.write_text(json.dumps({'reference_sha256':hashlib.sha256(ref.read_bytes()).hexdigest(),'style_text':'test','glyphs':{'가':str(glyph)}}), encoding='utf-8')
            output = root / 'plan.json'
            cmd = [sys.executable, str(SCRIPT), '--reference', str(ref), '--style-text', 'test', '--existing', str(manifest), '--output', str(output)]
            subprocess.run(cmd, check=True, capture_output=True)
            plan = json.loads(output.read_text(encoding='utf-8'))
            self.assertIn('가', plan['existing_png']); self.assertNotIn('가', plan['missing'])
            self.assertTrue(all(len(batch) <= 20 for batch in plan['batches']))
            cmd[cmd.index('test')] = 'different'; cmd[-1] = str(root/'invalid.json')
            self.assertNotEqual(subprocess.run(cmd, capture_output=True).returncode, 0)

if __name__ == '__main__': unittest.main()
