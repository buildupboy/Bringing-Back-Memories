import test from 'node:test';
import assert from 'node:assert/strict';
import { splitHandwritingLetter, paginateHandwriting } from '../handwritingLetter.js';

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
});
