"""Run inside the official repository with its GPU dependencies installed."""
import argparse
import json
import sys
import unicodedata
import zipfile
from pathlib import Path


def hangul(c):
    return isinstance(c, str) and len(c) == 1 and '\uac00' <= c <= '\ud7a3' and unicodedata.normalize('NFC', c) == c


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--request', required=True)
    parser.add_argument('--weight', required=True)
    parser.add_argument('--output', default='re-dmfont-result.zip')
    args = parser.parse_args()
    sys.path.insert(0, str(Path.cwd()))
    import torch
    from PIL import Image
    from DM.models import Generator
    from inference import infer_DM

    if not torch.cuda.is_available():
        raise RuntimeError('Official infer_DM requires CUDA. Select a GPU runtime.')
    with zipfile.ZipFile(args.request) as archive:
        infos = archive.infolist()
        if len(infos) > 1001 or sum(i.file_size for i in infos) > 24 * 1024 * 1024 or any(i.file_size > 1024 * 1024 for i in infos) or len({i.filename for i in infos}) != len(infos):
            raise ValueError('Invalid or oversized request archive')
        manifest = json.loads(archive.read('manifest.json'))
        refs, targets = manifest.get('references'), manifest.get('targets')
        if manifest.get('version') != 1 or manifest.get('type') != 're-dmfont-request' or not isinstance(manifest.get('profileId'), str) or not isinstance(refs, list) or not isinstance(targets, list) or not refs or not targets or not all(hangul(c) for c in refs + targets) or len(set(refs)) != len(refs) or len(set(targets)) != len(targets):
            raise ValueError('Invalid request manifest')
        expected = {'manifest.json'} | {f'images/{ord(c):x}.png' for c in refs}
        if set(archive.namelist()) != expected:
            raise ValueError('Request image list does not match manifest')
        import io
        images = {}
        for c in refs:
            img = Image.open(io.BytesIO(archive.read(f'images/{ord(c):x}.png')))
            if img.format != 'PNG' or img.size != (128, 128):
                raise ValueError(f'Invalid reference image: {c}')
            images[c] = img.convert('L')
    decomposition = json.loads(Path('data/kor/decomposition_DM.json').read_text(encoding='utf-8'))
    unknown = [c for c in refs + targets if c not in decomposition]
    if unknown:
        raise ValueError(f'Characters absent from decomposition: {unknown}')
    available = [set() for _ in range(3)]
    for c in refs:
        for i, component in enumerate(decomposition[c]):
            available[i].add(component)
    missing = {c: [(i, component) for i, component in enumerate(decomposition[c]) if component not in available[i]] for c in targets}
    missing = {c: v for c, v in missing.items() if v}
    if missing:
        raise ValueError(f'Reference components missing for targets: {missing}. Add reference glyphs and export again.')
    model = Generator(n_heads=3, n_comps=68).cuda().eval()
    weights = torch.load(args.weight, map_location='cpu', weights_only=False)
    model.load_state_dict(weights.get('generator_ema', weights))
    result_dir = Path('re-dmfont-output')
    with torch.no_grad():
        infer_DM(model, result_dir, targets, {'reference': refs}, lambda key, c: images[c], decomposition, batch_size=16)
    with zipfile.ZipFile(args.output, 'w', compression=zipfile.ZIP_DEFLATED) as archive:
        archive.writestr('manifest.json', json.dumps({'version': 1, 'type': 're-dmfont-result', 'profileId': manifest['profileId'], 'characters': targets}, ensure_ascii=False))
        for c in targets:
            archive.write(result_dir / 'reference' / f'{c}.png', f'images/{ord(c):x}.png')
    print(f'Created {args.output}; inspect each glyph before approval.')


if __name__ == '__main__':
    main()
