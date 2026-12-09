"""Adapt the existing RE archive format to the attached notebook bridge."""
import hashlib
import json
import re
import uuid
import zipfile
from pathlib import Path

import re_bridge

_profiles = {}
_build_result = re_bridge.build_result


def read_re_request(path):
    path = Path(path)
    if path.stat().st_size > re_bridge.MAX_ZIP_BYTES:
        raise ValueError('Request archive is too large')
    with zipfile.ZipFile(path) as archive:
        re_bridge._validate_archive(archive)
        manifest = json.loads(archive.read('manifest.json'))
        if manifest.get('version') != 1 or manifest.get('type') != 're-dmfont-request':
            raise ValueError('Expected an RE handwriting request')
        key = manifest.get('profileId')
        if not isinstance(key, str) or not re.fullmatch(r're-handwriting-sample-[0-9a-fA-F-]{36}', key):
            raise ValueError('Invalid RE profile key')
        profile = str(uuid.UUID(key[len('re-handwriting-sample-'):]))
        refs = re_bridge._characters(manifest.get('references'), 'references')
        targets = re_bridge._characters(manifest.get('targets'), 'targets')
        if not refs or not targets or len(refs) != len(manifest['references']) or len(targets) != len(manifest['targets']) or set(refs) & set(targets):
            raise ValueError('Invalid references or targets')
        names = {c: f'images/{ord(c):x}.png' for c in refs}
        if set(archive.namelist()) != {'manifest.json', *names.values()}:
            raise ValueError('Reference image list does not match')
        images = {c: re_bridge.normalize_image(archive.read(names[c])) for c in refs}
    _profiles[profile] = key
    translated = {'profileId': profile, 'requestId': str(uuid.uuid4()),
                  'referenceChars': refs, 'targetChars': targets}
    return translated, images


def coverage_by_position(references, targets, decomposition):
    present = [set() for _ in range(3)]
    for char in references:
        if char not in decomposition or len(decomposition[char]) != 3:
            raise ValueError(f'Unknown reference: {char}')
        for position, component in enumerate(decomposition[char]):
            present[position].add(component)
    result = {}
    for char in targets:
        if char not in decomposition or len(decomposition[char]) != 3:
            result[char] = ['unknown-character']
        else:
            result[char] = [(i, component) for i, component in enumerate(decomposition[char]) if component not in present[i]]
    return result


def write_re_result(manifest, generated, destination):
    profile = manifest['profileId']
    if profile not in _profiles:
        raise ValueError('Request profile was not loaded in this session')
    destination = Path(destination)
    temporary = destination.with_suffix('.package.tmp')
    try:
        result = _build_result(manifest, generated, temporary)
        chars = result['generatedChars']
        with zipfile.ZipFile(temporary) as source, zipfile.ZipFile(destination, 'w', compression=zipfile.ZIP_DEFLATED) as output:
            output.writestr('manifest.json', json.dumps({'version': 1, 'type': 're-dmfont-result', 'profileId': _profiles[profile], 'characters': chars}, ensure_ascii=False))
            for char in chars:
                raw = source.read(f'generated/{char}.png')
                if hashlib.sha256(raw).hexdigest() != result['images'][char]['sha256']:
                    raise ValueError('Generated image checksum mismatch')
                output.writestr(f'images/{ord(char):x}.png', raw)
        return result
    finally:
        temporary.unlink(missing_ok=True)


re_bridge.read_request = read_re_request
re_bridge.component_coverage = coverage_by_position
re_bridge.build_result = write_re_result
