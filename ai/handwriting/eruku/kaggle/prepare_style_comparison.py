"""Prepare three private, non-personal five-line style comparison requests."""
import json
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parents[2]
out = root / 'work' / 'letter-style-comparison-v1'
out.mkdir(parents=True, exist_ok=False)
lines = ['언제나 너를 생각하며 오늘도 따뜻한 마음을 ', '전해. 함께 보낸 소중한 순간들을 오래오래 ', '기억할게. 힘든 날에도 너의 곁에서 ', '응원할게. 우리 앞으로도 서로 아끼며 웃는 ', '날을 많이 만들자.']
assert all(1 <= len(line.strip()) <= 30 for line in lines)
for index in range(1, 4):
    source = root / 'work' / 'public-eruku-probe' / 'styles' / f'reference-{index}.png'
    data = {'styleText':'언제나 행복하길 바라', 'lines':lines}
    with zipfile.ZipFile(out / f'style-{index}.zip', 'x', zipfile.ZIP_DEFLATED) as archive:
        archive.writestr('reference.png', source.read_bytes())
        archive.writestr('request.json', json.dumps(data,ensure_ascii=False,indent=2))
print(f'Prepared {len(lines)} lines for each of three styles; no upload performed.')
