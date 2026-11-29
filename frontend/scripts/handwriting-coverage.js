import { readFile } from 'node:fs/promises';
import { handwritingCoverage } from '../src/pages/memories/handwritingCoverage.js';

const source = await readFile(new URL('../src/pages/memories/HandwritingSamples.jsx', import.meta.url), 'utf8');
const block = source.match(/const sentences = \[([\s\S]*?)\];/);
if (!block) throw new Error('샘플 문장 목록을 찾지 못했습니다.');
const sentences = [...block[1].matchAll(/'([^']+)'/g)].map(match => match[1]);
if (sentences.length !== 20) throw new Error('예상한 20개 문장을 찾지 못했습니다.');
for (const [name, items] of [['간편', sentences.slice(0, 5)], ['정밀', sentences]]) {
  const result = handwritingCoverage(items.join(''));
  console.log(`${name}: 서로 다른 완성 음절 ${result.syllableCount}개`);
  for (const group of result.groups) console.log(`  ${group.label} ${group.found}/${group.total}, 빠진 항목: ${group.missing.join(' ') || '없음'}`);
}
console.log('자모 포함 여부만 측정합니다. 글자 분리 가능성, 글꼴 품질, 조합 결과는 검증하지 않습니다.');
