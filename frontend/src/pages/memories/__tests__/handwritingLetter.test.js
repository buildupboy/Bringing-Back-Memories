import test from 'node:test';
import assert from 'node:assert/strict';
import { acceptLineCandidate, discardLineCandidate, effectiveSourceDpi, lineCandidate, splitHandwritingLetter, paginateHandwriting } from '../handwritingLetter.js';

test('keeps explicit empty paragraphs and all original characters', () => {
  const source = '사랑하는 너에게\n\n오늘도 좋은 하루를 보내고 있니? 힘든 일이 있어도 너무 걱정하지 마.\n\n항상 행복해.';
  const lines = splitHandwritingLetter(source);
  assert.equal(lines.filter(x => x.blank).length, 2);
  assert.equal(lines.map(x => x.text).join(''), source.replaceAll('\n', ''));
  assert.ok(lines.filter(x => !x.blank).every(x => Array.from(x.text).length <= 30));
});
test('paginates 30 lines in order without cutting or empty pages', () => {
  const items = Array.from({ length: 30 }, (_, index) => ({ width: 400, height: 60, index }));
  const pages = paginateHandwriting(items, { width: 800, height: 400, marginX: 40, marginY: 40, fontHeight: 60, lineGap: 20, paragraphGap: 30 });
  assert.ok(pages.length > 1);
  assert.deepEqual(pages.flat().map(x => x.index), items.map(x => x.index));
  for (const page of pages) { assert.ok(page.length); for (const row of page) assert.ok(row.y + row.renderHeight <= 360); }
});
test('blank paragraphs cannot create empty pages', () => {
  const items = [{ blank: true }, { width: 20, height: 20 }, ...Array(20).fill({ blank: true }), { width: 20, height: 20 }];
  const pages = paginateHandwriting(items, { width: 100, height: 100, marginX: 10, marginY: 10, fontHeight: 20, lineGap: 5, paragraphGap: 20 });
  assert.equal(pages.length, 2); assert.ok(pages.every(x => x.length === 1));
});
test('splits long unbroken words and keeps whitespace', () => {
  const source = '가'.repeat(60) + '  끝';
  const lines = splitHandwritingLetter(source);
  assert.equal(lines.map(x => x.text).join(''), source);
  assert.ok(lines.every(x => Array.from(x.text).length <= 30));
  assert.ok(lines.some(x => x.forcedSplit));
});
test('keeps a regenerated candidate separate until accepted, or retains the original', () => {
  const original = { text: '사랑해', image: 'original', status: '완료', pendingText: '고마워' };
  const candidate = lineCandidate(original, 'new-image', '고마워');
  assert.equal(candidate.image, 'original'); assert.equal(candidate.candidateImage, 'new-image');
  assert.equal(discardLineCandidate(candidate).image, 'original');
  const accepted = acceptLineCandidate(candidate); assert.equal(accepted.image, 'new-image'); assert.equal(accepted.text, '고마워');
  assert.equal(lineCandidate({ text:'가', status:'실패' }, 'result', '가').image, 'result');
});
test('per-line positioning stays in safe area and preserves pages', () => {
  const options = { width:800, height:400, marginX:40, marginY:40, fontHeight:60, lineGap:20, paragraphGap:30 };
  const pages = paginateHandwriting([{width:400,height:60}, {width:400,height:60,lineScale:1.3,offsetX:100,gapBefore:30}], options);
  assert.equal(pages[0][1].x,140); assert.ok(pages[0][1].y >= pages[0][0].y + pages[0][0].renderHeight + 30);
  assert.ok(pages.flat().every(p=>p.x+p.renderWidth<=760 && p.y+p.renderHeight<=360));
});
test('long sample planning preserves 100 to 1000 characters without implying generation', () => {
  for (const n of [100,300,500,1000]) {
    const text = '사랑과 행복을 전합니다. '.repeat(100).slice(0,n);
    const result = splitHandwritingLetter(text);
    assert.equal(result.map(x=>x.text).join(''),text);
    assert.ok(result.every(x=>Array.from(x.text).length<=24));
  }
});
test('reports original pixel density at physical print size, not enlarged canvas density', () => {
  assert.equal(effectiveSourceDpi({width:100,renderWidth:200},1000,254),50);
  assert.equal(effectiveSourceDpi({width:100,renderWidth:0},1000,254),null);
});
