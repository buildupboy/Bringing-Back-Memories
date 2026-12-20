import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateIntegratedBook, moveContentGroup, paginateContentItem } from '../integratedBook.js';

let n = 0;
const makeId = () => `page-${++n}`;

test('long text is automatically split into ordered pages for one content item', () => {
  const item = { id: 'letter-1', type: 'letter', title: '편지', body: '가'.repeat(1400) };
  const pages = paginateContentItem(item, makeId);
  assert.ok(pages.length >= 2);
  assert.ok(pages.every((page) => page.itemId === item.id));
  assert.equal(pages.map((page) => page.body).join(''), item.body);
});

test('moving a multi-page content item preserves its internal pages and order', () => {
  const items = [{ id: 'photo', title: '사진' }, { id: 'letter', title: '편지' }];
  const pages = [
    { id: 'p1', itemId: 'photo' },
    { id: 'l1', itemId: 'letter' }, { id: 'l2', itemId: 'letter' },
  ];
  const result = moveContentGroup(pages, items, 0, 1);
  assert.deepEqual(result.pages.map((page) => page.id), ['l1', 'l2', 'p1']);
  assert.deepEqual(result.items.map((item) => item.id), ['letter', 'photo']);
});

test('page-based estimate applies the existing 20-page base and extra-page price', () => {
  assert.equal(estimateIntegratedBook(20), 34900);
  assert.equal(estimateIntegratedBook(24), 38100);
  assert.equal(estimateIntegratedBook(20, { cover: 'soft', paper: 'cream' }), 34900);
});
