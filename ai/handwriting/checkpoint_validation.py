"""Fetch release metadata and the official checkpoint; never deserialize it here."""
import hashlib
import json
import tarfile
import urllib.request
import zipfile
from pathlib import Path

METADATA_URL = 'https://api.github.com/repos/clovaai/dmfont/releases/tags/v1.0.0'
CHECKPOINT_URL = 'https://github.com/clovaai/dmfont/releases/download/v1.0.0/korean-handwriting.pth'


def valid_checkpoint_container(path):
    path = Path(path)
    if zipfile.is_zipfile(path) or tarfile.is_tarfile(path):
        return True
    with path.open('rb') as stream:
        prefix = stream.read(2)
    # Older torch.save uses a binary pickle stream rather than the newer ZIP format.
    return len(prefix) == 2 and prefix[0] == 0x80 and 2 <= prefix[1] <= 5


def fetch_official_checkpoint(destination):
    destination = Path(destination)
    temp = destination.with_name(destination.name + '.download')
    headers = {'User-Agent': 'RE-DMFont-validation', 'Accept': 'application/vnd.github+json'}
    try:
        request = urllib.request.Request(METADATA_URL, headers=headers)
        with urllib.request.urlopen(request, timeout=30) as response:
            metadata = json.load(response)
        matches = [asset for asset in metadata.get('assets', []) if asset.get('name') == 'korean-handwriting.pth']
        if len(matches) != 1:
            raise ValueError('Official release metadata has no unique Korean checkpoint')
        asset = matches[0]
        expected = asset.get('size')
        if type(expected) is not int or expected <= 0 or asset.get('browser_download_url') != CHECKPOINT_URL:
            raise ValueError('Official release metadata has an unexpected size or URL')
        request = urllib.request.Request(CHECKPOINT_URL, headers={'User-Agent': headers['User-Agent']})
        digest = hashlib.sha256()
        total = 0
        with urllib.request.urlopen(request, timeout=120) as response, temp.open('wb') as output:
            if 'text/html' in response.headers.get('Content-Type', '').lower():
                raise ValueError('Download returned HTML, not a checkpoint')
            while True:
                chunk = response.read(1024 * 1024)
                if not chunk:
                    break
                total += len(chunk)
                if total > expected:
                    raise ValueError('Downloaded file exceeds release size')
                digest.update(chunk)
                output.write(chunk)
        if total != expected:
            raise ValueError(f'Incomplete checkpoint: expected {expected} bytes, got {total}')
        if not valid_checkpoint_container(temp):
            raise ValueError('Unsupported checkpoint container or corrupt header')
        sha256 = digest.hexdigest()
        published = asset.get('digest')
        if published:
            if published.lower() != 'sha256:' + sha256:
                raise ValueError('Checkpoint digest does not match release metadata')
        temp.replace(destination)
        return {'size': total, 'sha256': sha256, 'release_digest_verified': bool(published)}
    finally:
        temp.unlink(missing_ok=True)
