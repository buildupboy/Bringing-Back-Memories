"""Create the RE-compatible notebook from the supplied UTF-8 notebook."""
import json
import sys
from pathlib import Path

source = Path(sys.argv[1])
destination = Path(__file__).with_name('RE_DMFont_Colab.ipynb')
notebook = json.loads(source.read_text(encoding='utf-8'))
adapter = Path(__file__).with_name('colab_re_adapter.py').read_text(encoding='utf-8')
cell = {'cell_type': 'code', 'execution_count': None, 'metadata': {}, 'outputs': [],
        'source': ["from pathlib import Path\n", f"Path('/content/colab_re_adapter.py').write_text({adapter!r}, encoding='utf-8')\n", "import sys\n", "sys.path.insert(0, '/content')\n", "import colab_re_adapter  # RE ZIP adapter; apply before loading run_official\n"]}
notebook['cells'].insert(4, cell)
for item in notebook['cells']:
    if item.get('cell_type') == 'markdown':
        item['source'] = [s.replace('re-handwriting-input-*.zip', 're-dmfont-request.zip').replace('`cli.py export`로 만든 요청 ZIP', 'RE에서 생성한 요청 ZIP') for s in item.get('source', [])]
    if item.get('cell_type') == 'code':
        item['execution_count'] = None
        item['outputs'] = []
        item['source'] = [s.replace("'scikit-image','scipy','pillow'", "'scikit-image','scipy','pillow','msgpack','adamp','lpips','tensorboardX'") for s in item.get('source', [])]
destination.write_text(json.dumps(notebook, ensure_ascii=False, indent=1), encoding='utf-8')
print(destination)
