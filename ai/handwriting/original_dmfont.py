"""Original NAVER DM-Font inference helpers, intended for a Colab GPU.

Imports and checkpoint loading are deliberately explicit. No generated image is
returned unless the official model's strict checkpoint load and inference succeed.
"""
import io
from pathlib import Path


def check_coverage(references, targets, decompose):
    if not references or not targets:
        raise ValueError('At least one reference and target are required')
    positions = [set() for _ in range(3)]
    for char in references:
        for i, component in enumerate(decompose(char)):
            positions[i].add(component)
    return {char: [(i, component) for i, component in enumerate(decompose(char))
                   if component not in positions[i]] for char in targets}


def load_original_model(repo, checkpoint):
    import sys
    import torch
    import yaml

    repo = Path(repo).resolve()
    if not torch.cuda.is_available():
        raise RuntimeError('Original DM-Font inference requires a CUDA GPU')
    sys.path.insert(0, str(repo))
    from models import MACore
    from datasets import kor_decompose as kor

    cfg = yaml.safe_load((repo / 'cfgs/kor.yaml').read_text(encoding='utf-8'))
    model = MACore(1, cfg['C'], 1, **cfg['g_args'], n_comps=kor.N_COMPONENTS,
                   n_comp_types=3, language='kor')
    print('2 MODEL_CREATE: SUCCESS (original MACore)')
    # Never fall back to unrestricted pickle loading if safe loading fails.
    print('3 CHECKPOINT_LOAD: 진행 (weights_only=True)')
    state = torch.load(str(checkpoint), map_location='cpu', weights_only=True)
    if not isinstance(state, dict) or not isinstance(state.get('generator_ema'), dict) or not state['generator_ema']:
        raise ValueError('Checkpoint has no valid generator_ema state dictionary')
    weights = state['generator_ema']
    if not any(isinstance(key, str) and key.startswith('component_encoder.') for key in weights):
        raise ValueError('Checkpoint does not appear to contain original MACore weights')
    model.load_state_dict(weights, strict=True)
    print('3 CHECKPOINT_LOAD: SUCCESS (strict=True)')
    return model.cuda().eval(), kor.decompose


def validate_png(raw):
    from PIL import Image
    if not isinstance(raw, bytes) or len(raw) > 1024 * 1024:
        raise ValueError('Invalid PNG bytes or size')
    with Image.open(io.BytesIO(raw)) as image:
        if image.format != 'PNG' or image.size != (128, 128):
            raise ValueError('Generated image must be 128x128 PNG')
        image.verify()
    with Image.open(io.BytesIO(raw)) as image:
        low, high = image.convert('L').getextrema()
        if high - low < 3:
            raise ValueError('Generated image is blank or nearly uniform')


def generate(model, decompose, images, targets, batch_size=4):
    import torch
    from torchvision import transforms
    from PIL import Image

    gaps = {char: items for char, items in check_coverage(images, targets, decompose).items() if items}
    if gaps:
        raise ValueError(f'Reference components missing by position: {gaps}')
    transform = transforms.Compose([transforms.Resize((128, 128)), transforms.ToTensor(),
                                    transforms.Normalize([0.5], [0.5])])
    refs = list(images)
    result = {}
    with torch.no_grad():
        model.reset_dynamic_memory()
        for start in range(0, len(refs), batch_size):
            batch = refs[start:start + batch_size]
            ids = torch.zeros(len(batch), dtype=torch.long, device='cuda')
            components = torch.tensor([decompose(c) for c in batch], dtype=torch.long, device='cuda')
            tensors = torch.stack([transform(Image.open(io.BytesIO(images[c])).convert('L')) for c in batch]).cuda()
            model.encode_write(ids, components, tensors, reset_dynamic_memory=False)
        for char in targets:
            ids = torch.zeros(1, dtype=torch.long, device='cuda')
            components = torch.tensor([decompose(char)], dtype=torch.long, device='cuda')
            out = model.read_decode(ids, components)[0].detach().cpu()
            if out.shape != (1, 128, 128) or not torch.isfinite(out).all():
                raise ValueError(f'Invalid output tensor for {char}')
            out = out.clamp(-1, 1)
            pixels = ((out[0] + 1) * 127.5).round().to(torch.uint8).numpy()
            buffer = io.BytesIO()
            Image.fromarray(pixels, mode='L').save(buffer, format='PNG')
            raw = buffer.getvalue()
            validate_png(raw)
            result[char] = raw
    return result
