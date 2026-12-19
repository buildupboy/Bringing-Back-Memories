"""Create a private Kaggle dataset and run one local-development request."""
import argparse
import subprocess
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('--request-zip', type=Path, required=True)
parser.add_argument('--work-dir', type=Path, required=True)
parser.add_argument('--username', required=True)
parser.add_argument('--slug', required=True)
args = parser.parse_args()

root = Path(__file__).resolve().parents[4]
python = root / 'ai' / 'handwriting' / 'work' / 'eruku-cpu' / 'Scripts' / 'python.exe'
cli = root / 'ai' / 'handwriting' / 'work' / 'kaggle-cli' / 'Scripts' / 'kaggle.exe'
if not python.is_file() or not cli.is_file():
    raise SystemExit('Project Python or Kaggle CLI environment is missing.')
work = args.work_dir.resolve()
dataset = work / 'dataset'
kernel = work / 'kernel'
output = work / 'output'
for directory in (dataset, kernel, output):
    directory.mkdir(parents=True, exist_ok=False)

subprocess.run([
    str(python), str(root / 'ai' / 'handwriting' / 'personal_font' / 'prepare_request.py'),
    str(args.request_zip.resolve()), '--output', str(dataset), '--username', args.username,
    '--dataset', args.slug, '--batch', '1', '--kernel-output', str(kernel),
], check=True, capture_output=True, text=True, encoding='utf-8', errors='replace')

# Kaggle's default dataset visibility is private when --public is omitted.
subprocess.run([str(cli), 'datasets', 'create', '-p', str(dataset), '--dir-mode', 'zip'],
               check=True, capture_output=True, text=True, encoding='utf-8', errors='replace')
subprocess.run([
    str(python), str(root / 'ai' / 'handwriting' / 'eruku' / 'kaggle' / 'run_private.py'),
    '--kernel-dir', str(kernel), '--output-dir', str(output),
], check=True, capture_output=True, text=True, encoding='utf-8', errors='replace')
result = output / 're-eruku-result.zip'
if not result.is_file() or result.stat().st_size > 55 * 1024 * 1024:
    raise SystemExit('Kaggle did not return a valid result archive.')
print(result)
