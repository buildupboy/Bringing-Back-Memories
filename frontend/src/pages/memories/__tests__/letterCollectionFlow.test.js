import test from 'node:test';
import assert from 'node:assert/strict';
import { insertHandwrittenPages } from '../letterCollectionFlow.js';
import { buildPrintLayout } from '../printLayout.js';

test('stores multiple generated pages on one letter and preserves its original fields', () => {
  const original = { id: 'a', type: '손편지', method: '사진', files: [{ data: 'data:image/png;base64,YQ==' }], text: '원본', paper: 'cream', author: '작성자', inclusion: '원본만' };
  const pages = [{ data: 'data:image/png;base64,Yg==' }, { data: 'data:image/png;base64,Yw==' }];
  const result = insertHandwrittenPages([original], 'a', pages, { targetText: '새 글' });
  assert.equal(result.letters.length, 1);
  assert.deepEqual(result.letters[0].files, original.files);
  assert.equal(result.letters[0].text, original.text);
  assert.equal(result.letters[0].author, original.author);
  assert.equal(result.letters[0].paper, original.paper);
  assert.deepEqual(result.letters[0].handwritingPages, pages);
  const layout = buildPrintLayout({ letters: result.letters }, text => text.length * 5);
  assert.deepEqual(layout.pages.filter(page => page.type === 'image').map(page => page.src), pages.map(file => file.data));
});

test('reapplying replaces pages without duplicating the letter', () => {
  const letter = { id: 'a', text: '원본', files: [], handwritingPages: [{ data: 'old' }] };
  const result = insertHandwrittenPages([letter], 'a', [{ data: 'new' }], { targetText: '새 글' });
  assert.equal(result.letters.length, 1);
  assert.deepEqual(result.letters[0].handwritingPages, [{ data: 'new' }]);
  assert.equal(result.letters[0].text, '원본');
});

test('does not change a draft when no generated pages were approved', () => {
  const letters = [{ id: 'a' }];
  assert.deepEqual(insertHandwrittenPages(letters, 'a', [], {}), { letters, selectedId: 'a' });
});

test('prints transparent handwriting with the letter paper while leaving old images unchanged', () => {
  const original = 'data:image/png;base64,YQ==';
  const ink = 'data:image/png;base64,Yg==';
  const letters = [
    { id: 'new', type: '손편지', inclusion: '텍스트만', paper: 'lined', handwritingPages: [{ data: original, transparentData: ink }] },
    { id: 'old', type: '손편지', inclusion: '원본만', handwritingPages: [{ data: original }] },
  ];
  const images = buildPrintLayout({ letters, letterPaper: 'cream' }, text => text.length * 5).pages.filter(page => page.type === 'image');
  assert.equal(images[0].src, ink);
  assert.equal(images[0].paper, 'lined');
  assert.equal(images[1].src, original);
  assert.equal(images[1].paper, undefined);
  assert.equal(letters[0].handwritingPages[0].data, original);
});
