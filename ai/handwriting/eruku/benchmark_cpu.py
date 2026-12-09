"""Run only with a real, user-provided handwriting image; no fallback output."""
import argparse
import os
import threading
import time
from pathlib import Path

import psutil
from inference_server import load_model, validate_image


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('image', type=Path)
    parser.add_argument('--style-text', required=True)
    parser.add_argument('--gen-text', default='사랑해')
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--repeats', type=int, default=2, choices=(1, 2))
    args = parser.parse_args()
    if args.output.exists():
        raise FileExistsError('Choose an output path that does not already exist')
    second = args.output.with_name(args.output.stem + '-run2.png')
    if args.repeats == 2 and second.exists():
        raise FileExistsError('Second output path already exists')
    if psutil.virtual_memory().available < 5 * 1024**3:
        raise RuntimeError('Less than 5 GiB RAM available; refusing to load a multi-gigabyte model. This is a conservative guard, not a measured requirement.')
    content_type = 'image/png' if args.image.suffix.lower() == '.png' else 'image/jpeg'
    image = validate_image(args.image.read_bytes(), content_type)
    process = psutil.Process()
    stop = threading.Event()
    def monitor():
        while not stop.wait(10):
            available = psutil.virtual_memory().available
            print(f'CPU {process.cpu_percent():.1f}%; RSS {process.memory_info().rss / 1024**2:.0f} MiB; system available {available / 1024**2:.0f} MiB', flush=True)
            if available < 512 * 1024**2:
                print('Stopping immediately: system available RAM is below 512 MiB', flush=True)
                os._exit(2)
    threading.Thread(target=monitor, daemon=True).start()
    started = time.perf_counter()
    print('Loading model and VAE on CPU...', flush=True)
    model, torch = load_model('cpu')
    loaded = time.perf_counter()
    print(f'Model loaded in {loaded-started:.2f}s', flush=True)
    for index in range(args.repeats):
        inference_start = time.perf_counter()
        print(f'Starting inference {index+1}/{args.repeats}', flush=True)
        with torch.inference_mode():
            result = model.generate_handwriting(style_image=image, style_text=args.style_text, gen_text=args.gen_text, cfg_scale=1.5)
        finished = time.perf_counter()
        if result.width < 2 or result.height < 2 or result.convert('L').getextrema()[0] >= 245:
            raise RuntimeError('Model returned an empty or invalid image')
        output = args.output if index == 0 else second
        result.save(output, format='PNG')
        print(f'Inference {index+1}: {finished-inference_start:.2f}s; output: {output}', flush=True)
    stop.set()
    mem = process.memory_info()
    print(f'RSS at completion: {mem.rss / 1024**2:.1f} MiB')
    if hasattr(mem, 'peak_wset'):
        print(f'Peak working set: {mem.peak_wset / 1024**2:.1f} MiB')
    print(f'Output: {args.output}; verify text and style visually')


if __name__ == '__main__':
    main()
