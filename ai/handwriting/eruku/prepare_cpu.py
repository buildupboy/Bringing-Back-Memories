"""Inspect or prefetch the exact resources used by the upstream Eruku loader."""
import argparse
import fnmatch
import os
import shutil
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
CACHE = ROOT.parent / 'work' / 'hf-cache'
os.environ.setdefault('HF_HOME', str(CACHE))
os.environ.setdefault('HF_HUB_DISABLE_PROGRESS_BARS', '0')

import psutil
from huggingface_hub import HfApi, snapshot_download

RESOURCES = {
    'HERIUN/eruku_korean': ['config.json', 'configuration_eruku.py', 'modeling_eruku.py', 'model.safetensors'],
    'HERIUN/emuru_vae_korean': ['config.json', 'diffusion_pytorch_model.safetensors'],
    'google-t5/t5-large': ['config.json'],
    'google/byt5-small': ['*.json', '*.txt', '*.model', '*.tiktoken'],
}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--download', action='store_true', help='Download after the resource checks; otherwise print metadata only')
    args = parser.parse_args()
    print('HF_HOME:', os.environ['HF_HOME'], flush=True)
    memory = psutil.virtual_memory()
    disk = shutil.disk_usage(CACHE if CACHE.exists() else ROOT)
    print(f'RAM available: {memory.available / 2**30:.2f} GiB; disk free: {disk.free / 2**30:.2f} GiB', flush=True)
    api = HfApi()
    selected = {}
    for repo, patterns in RESOURCES.items():
        info = api.model_info(repo, files_metadata=True)
        items = [(f.rfilename, f.size) for f in info.siblings if any(fnmatch.fnmatch(f.rfilename, p) for p in patterns)]
        if not items:
            raise RuntimeError(f'No expected files found in {repo}')
        selected[repo] = (info.sha, items)
        print(f'\n{repo} revision={info.sha}', flush=True)
        for name, size in items:
            print(f'  {name}: {size if size is not None else "unknown"} bytes', flush=True)
    sizes = [size for _, items in selected.values() for _, size in items]
    print(f'\nKnown file total: {sum(size for size in sizes if size is not None)} bytes; unknown sizes: {sum(size is None for size in sizes)}', flush=True)
    if not args.download:
        return
    # In addition to the files themselves, Windows may copy cache snapshots when symlinks are unavailable.
    if memory.available < 1024**3:
        raise RuntimeError('Available RAM is below 1 GiB; refusing to start downloads while the machine is under memory pressure.')
    if disk.free < 8 * 1024**3:
        raise RuntimeError('Less than 8 GiB disk space is available; refusing to download.')
    stop = threading.Event()
    def monitor():
        while not stop.wait(10):
            available = psutil.virtual_memory().available
            free = shutil.disk_usage(CACHE if CACHE.exists() else ROOT).free
            partial = sum(p.stat().st_size for p in CACHE.rglob('*.incomplete') if p.is_file())
            print(f'Progress: partial file logical sizes {partial / 2**30:.2f} GiB (may be preallocated); available RAM {available / 2**30:.2f} GiB; disk free {free / 2**30:.2f} GiB', flush=True)
            if available < 512 * 1024**2 or free < 2 * 1024**3:
                print('Stopping download because system resources are critically low.', flush=True)
                os._exit(2)
    threading.Thread(target=monitor, daemon=True).start()
    start = time.monotonic()
    for repo, (revision, _) in selected.items():
        print(f'Downloading {repo}; cache is reused. Progress shown by Hugging Face:', flush=True)
        path = snapshot_download(repo, revision='main', allow_patterns=RESOURCES[repo], max_workers=2)
        if Path(path).name != revision:
            raise RuntimeError(f'{repo} changed during the download; inspect the new revision before continuing')
        print(f'Download completed: {repo}; elapsed: {time.monotonic() - start:.1f}s', flush=True)
    stop.set()
    print(f'All requested resources downloaded; elapsed: {time.monotonic() - start:.1f}s', flush=True)


if __name__ == '__main__':
    main()
