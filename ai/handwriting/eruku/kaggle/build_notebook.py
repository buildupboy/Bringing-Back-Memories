"""Build a self-contained notebook from the auditable inference script."""
import json
from pathlib import Path

root = Path(__file__).resolve().parent
bootstrap = '''import sys, subprocess, os\nprint("Kaggle 기본 Python:", sys.version, flush=True)\nsubprocess.run(["nvidia-smi"], check=True)\nsubprocess.run([sys.executable, "-m", "pip", "install", "uv"], check=True)\nsubprocess.run([sys.executable, "-m", "uv", "venv", "--python", "3.12", "--managed-python", "/kaggle/temp/re-eruku-venv"], check=True)\npython312 = "/kaggle/temp/re-eruku-venv/bin/python"\nsubprocess.run([sys.executable, "-m", "uv", "pip", "install", "--python", python312, "torch==2.9.0", "torchvision==0.24.0", "transformers>=5.5,<6", "diffusers>=0.32,<1", "accelerate>=1,<2", "einops>=0.8,<1", "safetensors>=0.4,<1", "opencv-python-headless>=4.10", "pillow>=10,<13"], check=True)\n'''
def cell(kind, text):
    result = {'cell_type': kind, 'metadata': {}, 'source': text.splitlines(keepends=True)}
    if kind == 'code': result.update(execution_count=None, outputs=[])
    return result
source = (root / 'run_eruku.py').read_text(encoding='utf-8')
run_cell = 'from pathlib import Path\nscript = Path("/kaggle/temp/re-eruku-run.py")\nscript.write_text(' + repr(source) + ', encoding="utf-8")\nsubprocess.run([python312, str(script)], check=True)\n'
notebook = {'cells': [cell('markdown', '# RE Eruku Kaggle 실험\n비공개 노트북과 비공개 시험 데이터만 사용하세요. 실제 실행 전까지 검증되지 않은 실험 코드입니다.\n'), cell('code', bootstrap), cell('code', run_cell)], 'metadata': {'kernelspec': {'display_name': 'Python 3', 'language': 'python', 'name': 'python3'}}, 'nbformat': 4, 'nbformat_minor': 5}
(root / 'RE_Eruku_Kaggle.ipynb').write_text(json.dumps(notebook, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
