import importlib.util
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from PIL import Image, ImageDraw
from fontTools.ttLib import TTFont

ROOT = Path(__file__).parent
spec = importlib.util.spec_from_file_location('glyph_inventory', ROOT/'glyph_inventory.py')
module = importlib.util.module_from_spec(spec); spec.loader.exec_module(module)

class InventoryTests(unittest.TestCase):
    def test_ks_has_2350_unique_syllables(self):
        chars = module.ks_syllables()
        self.assertEqual(len(chars), 2350); self.assertEqual(len(set(chars)), 2350)

    def test_status_separation_resume_and_draft(self):
        with tempfile.TemporaryDirectory() as temp:
            p=Path(temp); ref=p/'reference.png'; Image.new('RGB',(30,30),'white').save(ref)
            out=p/'result'; out.mkdir(); image=Image.new('RGB',(30,30),'white'); ImageDraw.Draw(image).rectangle((5,5,20,20),fill='black'); image.save(out/'line-01.png')
            (out/'report.json').write_text(json.dumps({'lines':[{'index':1,'file':'line-01.png'}]}),encoding='utf-8')
            request=p/'request.json'; request.write_text(json.dumps({'styleText':'test','lines':['가']}),encoding='utf-8')
            inv=p/'inventory.json'; script=str(ROOT/'glyph_inventory.py')
            def invoke(*args): return subprocess.run([sys.executable,script,'--inventory',str(inv),*args],capture_output=True,check=True)
            invoke('init','--reference',str(ref),'--style-text','test','--targets','가나다')
            invoke('import-legacy','--request',str(request),'--results',str(out),'--reference',str(ref))
            plan=p/'plan.json'; invoke('plan','--output',str(plan)); self.assertEqual(json.loads(plan.read_text(encoding='utf-8'))['glyphs'],['나','다'])
            result=json.loads(inv.read_text(encoding='utf-8')); self.assertEqual(result['glyphs']['가']['status'],'GENERATED')
            subprocess.run([sys.executable,str(ROOT/'build_inventory_font.py'),'--inventory',str(inv),'--output',str(p/'draft'),'--mode','draft'],check=True,capture_output=True)
            with TTFont(p/'draft/personal-font.ttf') as font: self.assertIn(ord('가'),font.getBestCmap())
            self.assertNotEqual(subprocess.run([sys.executable,str(ROOT/'build_inventory_font.py'),'--inventory',str(inv),'--output',str(p/'approved'),'--mode','approved'],capture_output=True).returncode,0)
            invoke('mark','--characters','가','--status','APPROVED')
            subprocess.run([sys.executable,str(ROOT/'build_inventory_font.py'),'--inventory',str(inv),'--output',str(p/'approved'),'--mode','approved'],check=True,capture_output=True)

if __name__ == '__main__': unittest.main()
