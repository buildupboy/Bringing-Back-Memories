"""Run an already configured private notebook and collect its output locally."""
import argparse
import json
import subprocess
import time
import zipfile
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('--kernel-dir', type=Path, required=True)
parser.add_argument('--output-dir', type=Path, required=True)
parser.add_argument('--collect-only', action='store_true')
args = parser.parse_args()
meta = json.loads((args.kernel_dir / 'kernel-metadata.json').read_text(encoding='utf-8'))
if str(meta.get('is_private')).lower() != 'true' or not meta.get('id'):
    raise SystemExit('A private kernel with an explicit id is required.')
if not meta.get('dataset_sources'):
    raise SystemExit('A separately verified private test dataset is required.')
if args.output_dir.exists() and any(args.output_dir.iterdir()):
    raise SystemExit('Choose a new empty output directory to avoid reusing an old report.')
cli = Path(__file__).resolve().parents[2] / 'work' / 'kaggle-cli' / 'Scripts' / 'kaggle.exe'
if not cli.is_file():
    raise SystemExit('Kaggle CLI was not found in the project work environment.')
def call(*params):
    return subprocess.run([str(cli), *map(str, params)], check=True, text=True, encoding='utf-8', errors='replace', capture_output=True).stdout
started = time.monotonic()
if not args.collect_only:
    print(call('kernels', 'push', '-p', args.kernel_dir, '--accelerator', 'NvidiaTeslaT4', '-t', '3600'), flush=True)
    while True:
        status = call('kernels', 'status', meta['id']).strip()
        print(status, flush=True)
        if 'COMPLETE' in status or 'ERROR' in status or 'CANCEL' in status:
            break
        if time.monotonic() - started > 3900:
            raise SystemExit('Status polling timed out; check the Kaggle console.')
        time.sleep(20)
args.output_dir.mkdir(parents=True, exist_ok=True)
print(call('kernels', 'output', meta['id'], '-p', args.output_dir), flush=True)
report_path = args.output_dir / 're-eruku-results' / 'report.json'
if not report_path.exists():
    raise SystemExit('No model report was returned; generation is unverified.')
report = json.loads(report_path.read_text(encoding='utf-8'))
for line in report.get('lines', []):
    file = report_path.parent / line['file']
    if not file.is_file() or file.read_bytes()[:8] != b'\x89PNG\r\n\x1a\n':
        raise SystemExit(f"Invalid or missing PNG: {line['file']}")
if not report.get('success'):
    raise SystemExit('Model execution failed; inspect report.json and Kaggle logs.')
if not report.get('requestId') or not report.get('lines') or any(not item.get('text') for item in report['lines']):
    raise SystemExit('The report is missing request identity or generated lines.')
result_path = args.output_dir / 're-eruku-result.zip'
manifest = {
    'version': 1,
    'type': 're-eruku-batch-result',
    'requestId': report['requestId'],
    'lines': [
        {'index': item['index'], 'text': item['text'], 'file': f"images/{item['file']}"}
        for item in report['lines']
    ],
}
with zipfile.ZipFile(result_path, 'w', compression=zipfile.ZIP_STORED) as archive:
    archive.writestr('manifest.json', json.dumps(manifest, ensure_ascii=False))
    for item in report['lines']:
        archive.write(report_path.parent / item['file'], f"images/{item['file']}")
print(f"Model success: {report.get('success')}; generated: {len(report.get('lines', []))}; elapsed: {time.monotonic() - started:.1f}s")
print(f'Result ZIP: {result_path}')
