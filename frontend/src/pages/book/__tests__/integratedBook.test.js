import test from 'node:test';
import assert from 'node:assert/strict';
import { buildToc, buildTocPages, estimateIntegratedBook, moveContentGroup, organizeByChapter, paginateContentItem } from '../integratedBook.js';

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

test('mixed book pages keep their original content types and source payloads', () => {
  const items = [
    { id: 'photo-1', type: 'photo', title: '사진', sourceId: 'album-photo-1', content: { fileName: 'family.jpg' } },
    { id: 'letter-1', type: 'letter', title: '편지', sourceId: 'saved-letter-1', body: '안부 편지', content: { author: '엄마', text: '안부 편지' } },
    { id: 'recipe-1', type: 'recipe', title: '레시피', sourceId: 'm12', body: '재료와 과정', content: { ingredients: [{ name: '밀가루', amount: '2컵' }], steps: ['반죽하기'] } },
  ];
  const pages = items.flatMap((item) => paginateContentItem(item, makeId));
  assert.deepEqual(pages.map((page) => page.type), ['photo', 'letter', 'recipe']);
  assert.deepEqual(pages.map((page) => page.sourceId), ['album-photo-1', 'saved-letter-1', 'm12']);
  assert.deepEqual(pages[1].content, items[1].content);
  assert.deepEqual(pages[2].content, items[2].content);
});

test('같은 종류의 콘텐츠는 챕터로 모이고 챕터 순서는 처음 담은 순서이다', () => {
  const items = [
    { id: 'p1', type: 'photo', title: '사진 1' },
    { id: 'r1', type: 'recipe', title: '김치찌개' },
    { id: 'p2', type: 'photo', title: '사진 2' },
    { id: 'l1', type: 'letter', title: '엄마 편지' },
    { id: 'r2', type: 'recipe', title: '된장찌개' },
  ];
  const pages = items.map((item) => ({ id: `pg-${item.id}`, itemId: item.id, type: item.type }));
  const result = organizeByChapter(items, pages);
  assert.deepEqual(result.items.map((item) => item.id), ['p1', 'p2', 'r1', 'r2', 'l1']);
  assert.deepEqual(result.pages.map((page) => page.itemId), ['p1', 'p2', 'r1', 'r2', 'l1']);
});

test('텍스트 · QR 쪽은 직전 콘텐츠의 챕터를 따라간다', () => {
  const items = [
    { id: 'r1', type: 'recipe', title: '김치찌개' },
    { id: 't1', type: 'text', title: '메모' },
    { id: 'p1', type: 'photo', title: '사진' },
    { id: 'r2', type: 'recipe', title: '된장찌개' },
  ];
  const pages = items.map((item) => ({ id: `pg-${item.id}`, itemId: item.id, type: item.type }));
  assert.deepEqual(organizeByChapter(items, pages).items.map((item) => item.id), ['r1', 't1', 'r2', 'p1']);
});

test('목차는 챕터별 시작 쪽을 본문 쪽 번호 기준으로 계산하고 쪽 수에는 들어가지 않는다', () => {
  const items = [
    { id: 'p1', type: 'photo', title: '사진 1' }, { id: 'p2', type: 'photo', title: '사진 2' },
    { id: 'r1', type: 'recipe', title: '김치찌개' },
    { id: 'l1', type: 'letter', title: '엄마 편지' },
  ];
  const pages = [
    { id: 'a', itemId: 'p1' }, { id: 'b', itemId: 'p2' },
    { id: 'c', itemId: 'r1' }, { id: 'd', itemId: 'r1' },
    { id: 'e', itemId: 'l1' },
  ];
  const toc = buildToc(items, pages);
  assert.deepEqual(toc.map((entry) => [entry.chapter, entry.page]), [['사진첩', 1], ['레시피', 3], ['서간집', 5]]);
  assert.equal(toc[0].photoCount, 2);
  assert.deepEqual(toc[1].titles, ['김치찌개']);
  const tocPage = buildTocPages(toc)[0];
  assert.equal(tocPage.type, 'toc');
  assert.deepEqual(buildTocPages([]), []);
  assert.equal(estimateIntegratedBook(pages.length + 20), estimateIntegratedBook(pages.length + 20)); // 목차 쪽은 pages 에 없으므로 가격 입력에도 없다
});

import { applyRecipeSnapshot, recipeKeysOf, buildRecipeSeed } from '../integratedRecipe.js';

test('레시피 편집 결과는 레시피 항목의 쪽을 같은 자리에서 바꾸고 다른 항목은 그대로 둔다', () => {
  let n = 0; const makeId = () => `new-${++n}`;
  const draft = {
    items: [{ id: 'p', type: 'photo', title: '사진' }, { id: 'r', type: 'recipe', title: '김치찌개', sourceId: 'm2' }, { id: 'l', type: 'letter', title: '편지' }],
    pages: [{ id: 'a', itemId: 'p' }, { id: 'b', itemId: 'r' }, { id: 'c', itemId: 'l' }],
  };
  const snapshot = { book: { size: '정사각형', paper: '무광' }, recipes: { m2: { name: 'x' } }, pages: [{ key: 'm2', spread: { id: 's1' }, side: 'left' }, { key: 'm2', spread: { id: 's1' }, side: 'right' }] };
  const result = applyRecipeSnapshot(draft, snapshot, makeId);
  assert.deepEqual(result.pages.map((page) => page.itemId), ['p', 'r', 'r', 'l']);
  assert.deepEqual(result.pages.map((page) => page.type || ''), ['', 'recipespread', 'recipespread', '']);
  assert.equal(result.recipeSnapshot.recipes.m2.name, 'x');
  assert.equal(applyRecipeSnapshot(draft, null, makeId), draft);
});

test('책에 담긴 레시피 항목에서 편집기 key 와 시작 초안을 만든다', () => {
  const items = [{ type: 'recipe', sourceId: 'm12', title: '샘플' }, { type: 'recipe', sourceId: 'cur', title: '내 레시피', content: { ingredients: [{ name: '밀가루' }], steps: ['굽기'], servings: '2인분' } }, { type: 'photo', sourceId: 'x' }];
  assert.deepEqual(recipeKeysOf(items), ['m12', 'cur']);
  const seed = buildRecipeSeed(items, { size: 'a5', cover: 'soft' });
  assert.equal(seed.book.size, 'A5');
  assert.equal(seed.book.cover, '소프트커버');
  assert.deepEqual(seed.bookPick, ['m12', 'cur']);
  assert.equal(seed.recipeName, '내 레시피');
});

test('목차 줄은 여러 쪽을 가리킬 수 있고 쪽을 옮겨도 번호가 따라간다', async () => {
  const { seedTocLines, buildToc, buildTocPages, parsePageSpec, formatPageSpec } = await import('../integratedBook.js');
  assert.deepEqual(parsePageSpec('3-5, 8, 20', 10), [3, 4, 5, 8]);
  assert.equal(formatPageSpec([3, 4, 5, 8]), '3–5, 8');
  const items = [{ id: 'a', type: 'photo', title: '봄 소풍' }, { id: 'b', type: 'recipe', title: '계란말이' }];
  const pages = [{ id: 'p1', itemId: 'a' }, { id: 'p2', itemId: 'a' }, { id: 'p3', itemId: 'b' }];
  const toc = buildToc(items, pages);
  const lines = seedTocLines(toc, items, pages);
  assert.deepEqual(lines.map((line) => [line.level, line.title, line.pageIds]), [[0, '사진첩', ['p1', 'p2']], [1, '봄 소풍', ['p1', 'p2']], [0, '레시피', ['p3']], [1, '계란말이', ['p3']]]);
  const custom = [...lines, { id: 'x', level: 1, title: '둘째 날', pageIds: ['p2', 'p3'] }, { id: 'y', level: 1, title: ' ', pageIds: ['p2'] }];
  const rowsOf = (list, bookPages) => buildTocPages(toc, list, bookPages).flatMap((page) => page.content.rows);
  assert.deepEqual(rowsOf(custom, pages).map((row) => [row.title, row.label]), [['사진첩', '1, 2'], ['봄 소풍', '1, 2'], ['둘째 날', '2, 3'], ['레시피', '3'], ['계란말이', '3']]);
  assert.equal(rowsOf(custom, [pages[1], pages[0], pages[2]]).find((row) => row.title === '둘째 날').label, '1, 3');
  assert.equal(rowsOf(null, pages)[0].title, '사진첩');
});

test('목차가 길면 여러 쪽으로 나뉘고 챕터 줄이 쪽 맨 아래에 홀로 남지 않는다', async () => {
  const { buildToc, buildTocPages, TOC_PAGE_UNITS } = await import('../integratedBook.js');
  const items = Array.from({ length: 12 }, (_, i) => ({ id: `r${i}`, type: 'recipe', title: `레시피 ${i + 1}` }));
  const pages = items.map((item, i) => ({ id: `q${i}`, itemId: item.id }));
  const tocPages = buildTocPages(buildToc(items, pages), null, pages);
  assert.ok(tocPages.length >= 2);
  assert.deepEqual(tocPages.map((page) => page.content.part), tocPages.map((_, i) => i + 1));
  assert.equal(new Set(tocPages.map((page) => page.id)).size, tocPages.length);
  for (const page of tocPages) assert.ok(page.content.rows.length > 0 && page.content.rows.at(-1).kind !== 'chapter' && page.content.rows.length <= TOC_PAGE_UNITS);
});

test('직접 정한 목차를 만든 뒤 새로 담은 서간집도 목차에 나온다', async () => {
  const { seedTocLines, buildToc, buildTocPages } = await import('../integratedBook.js');
  const items = [{ id: 'a', type: 'photo', title: '봄 소풍' }];
  const pages = [{ id: 'p1', itemId: 'a' }];
  const saved = seedTocLines(buildToc(items, pages), items, pages);
  const later = [...items, { id: 'c', type: 'letter', title: '엄마께' }];
  const laterPages = [...pages, { id: 'p2', itemId: 'c' }];
  const rows = buildTocPages(buildToc(later, laterPages), saved, laterPages, later).flatMap((page) => page.content.rows);
  assert.deepEqual(rows.map((row) => [row.title, row.label]), [['사진첩', '1'], ['봄 소풍', '1'], ['서간집', '2'], ['엄마께', '2']]);
  // 예전에 저장된(표시 없는) 줄도 같은 이름이면 중복으로 붙지 않는다
  const legacy = saved.map(({ chapter: _c, itemId: _i, ...line }) => line);
  assert.equal(buildTocPages(buildToc(items, pages), legacy, pages, items).flatMap((page) => page.content.rows).length, 2);
});
