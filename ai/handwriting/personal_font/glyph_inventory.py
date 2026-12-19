"""Local provenance-aware inventory for a single handwriting reference."""
import argparse
import hashlib
import json
import os
from pathlib import Path
from PIL import Image

STATUSES = ('PENDING', 'GENERATED', 'APPROVED', 'NEEDS_REVIEW', 'NEEDS_REGENERATION', 'FAILED')

def ks_syllables():
    chars = []
    for code in range(0xAC00, 0xD7A4):
        c = chr(code)
        try: encoded = c.encode('euc_kr')
        except UnicodeEncodeError: continue
        if len(encoded) == 2 and 0xB0 <= encoded[0] <= 0xC8 and 0xA1 <= encoded[1] <= 0xFE:
            chars.append(c)
    if len(chars) != 2350: raise RuntimeError('Unexpected KS X 1001 syllable count.')
    return chars

def save(path, data):
    tmp = path.with_suffix(path.suffix + '.tmp')
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding='utf-8')
    os.replace(tmp, path)

def main():
    parser = argparse.ArgumentParser(); parser.add_argument('--inventory', type=Path, required=True)
    sub = parser.add_subparsers(dest='command', required=True)
    init = sub.add_parser('init'); init.add_argument('--reference', type=Path, required=True); init.add_argument('--style-text', required=True); init.add_argument('--targets', default=''); init.add_argument('--plan', type=Path); init.add_argument('--include-ks', action='store_true')
    add = sub.add_parser('import-legacy'); add.add_argument('--request', type=Path, required=True); add.add_argument('--results', type=Path, required=True); add.add_argument('--reference', type=Path, required=True)
    imp = sub.add_parser('import-report'); imp.add_argument('--report', type=Path, required=True); imp.add_argument('--reference', type=Path, required=True); imp.add_argument('--request', type=Path, required=True)
    mark = sub.add_parser('mark'); mark.add_argument('--characters', required=True); mark.add_argument('--status', choices=STATUSES, required=True)
    plan = sub.add_parser('plan'); plan.add_argument('--max', type=int, default=500); plan.add_argument('--output', type=Path, required=True)
    sub.add_parser('summary')
    args = parser.parse_args(); path = args.inventory
    if args.command == 'init':
        if path.exists(): raise SystemExit('Inventory already exists; refusing overwrite.')
        existing = json.loads(args.plan.read_text(encoding='utf-8-sig')) if args.plan else None
        digest = hashlib.sha256(args.reference.read_bytes()).hexdigest()
        if existing and (existing.get('reference_sha256') != digest or existing.get('style_text') != args.style_text): raise SystemExit('Plan reference differs.')
        planned = list(existing.get('existing_png', {})) + [c for batch in existing.get('batches', []) for c in batch] if existing else []
        chars = list(dict.fromkeys([c for c in args.targets if '가' <= c <= '힣'] + planned + (ks_syllables() if args.include_ks else [])))
        if not chars or not args.style_text.strip(): raise SystemExit('Targets and transcription required.')
        data = {'reference_sha256':digest, 'styleText':args.style_text, 'glyphs':{c:{'status':'PENDING'} for c in chars}}
        path.parent.mkdir(parents=True, exist_ok=True); save(path, data); return
    data = json.loads(path.read_text(encoding='utf-8-sig')); glyphs = data['glyphs']
    if args.command in ('import-legacy', 'import-report'):
        if hashlib.sha256(args.reference.read_bytes()).hexdigest() != data['reference_sha256']: raise SystemExit('Reference does not match inventory.')
        if args.command == 'import-legacy':
            req = json.loads(args.request.read_text(encoding='utf-8-sig'))
            if req['styleText'] != data['styleText']: raise SystemExit('Reference transcription differs.')
            report = json.loads((args.results/'report.json').read_text(encoding='utf-8'))
            items = [(req['lines'][x['index']-1], args.results/x['file']) for x in report.get('lines', [])]
        else:
            req = json.loads(args.request.read_text(encoding='utf-8-sig'))
            if req.get('styleText') != data['styleText']: raise SystemExit('Reference transcription differs.')
            report = json.loads(args.report.read_text(encoding='utf-8'))
            if report.get('reference_sha256') and report['reference_sha256'] != data['reference_sha256']: raise SystemExit('Report reference differs.')
            for entry in report.get('glyphs', []):
                if entry.get('status') == 'failed' and entry.get('character') in req.get('glyphs', []) and glyphs.get(entry['character'], {}).get('status') == 'PENDING':
                    glyphs[entry['character']] = {'status':'FAILED','error_type':entry.get('error_type','unknown')}
            items = [(x['character'], args.report.parent/x['file']) for x in report.get('glyphs', []) if x.get('status') == 'generated']
            if any(c not in req.get('glyphs', []) or p.name != f'U+{ord(c):04X}.png' for c,p in items): raise SystemExit('Result does not match request.')
        for c, image_path in items:
            if c not in glyphs: raise SystemExit(f'Unexpected glyph {c}')
            if glyphs[c]['status'] not in ('PENDING', 'FAILED', 'NEEDS_REGENERATION'): continue
            with Image.open(image_path) as img:
                if img.format != 'PNG': raise ValueError('Expected PNG.')
                img.verify()
            previous = glyphs[c]
            history = list(previous.get('history', []))
            if previous.get('image'): history.append({k:previous[k] for k in ('image','sha256','status') if k in previous})
            glyphs[c] = {'status':'GENERATED','image':str(image_path.resolve()),'sha256':hashlib.sha256(image_path.read_bytes()).hexdigest()}
            if history: glyphs[c]['history'] = history
        save(path,data)
    elif args.command == 'mark':
        for c in set(args.characters):
            if c not in glyphs: raise SystemExit(f'Unknown glyph {c}')
            if args.status in ('APPROVED','GENERATED','NEEDS_REVIEW') and not glyphs[c].get('image'): raise SystemExit(f'No image for {c}')
        for c in set(args.characters): glyphs[c]['status'] = args.status
        save(path,data)
    elif args.command == 'plan':
        if not 1 <= args.max <= 2350: raise SystemExit('Batch max must be 1..2350.')
        missing = [c for c, v in glyphs.items() if v['status'] in ('PENDING','FAILED','NEEDS_REGENERATION')][:args.max]
        with args.output.open('x',encoding='utf-8') as f: json.dump({'styleText':data['styleText'],'glyphs':missing,'reference_sha256':data['reference_sha256']},f,ensure_ascii=False,indent=2)
        print('Remaining in plan:',len(missing))
    elif args.command == 'summary':
        print(json.dumps({s:sum(v['status']==s for v in glyphs.values()) for s in STATUSES},ensure_ascii=False))

if __name__ == '__main__': main()
