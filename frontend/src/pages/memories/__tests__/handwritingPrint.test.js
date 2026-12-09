import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPrintLayout } from '../printLayout.js';

test('handwriting applies to letter text across pages without changing metadata', () => {
  const glyphs = [{ label: '가', data: 'data:image/png;base64,AA==' }];
  const book = { letters: [{ title: '제목', inclusion: '텍스트만', text: '가나\n'.repeat(40), handwriting: { glyphs } }] };
  const pages = buildPrintLayout(book, text => [...text].length).pages.filter(page => page.type === 'text');
  assert.equal(pages[0].glyphs, null);
  const body = pages.filter(page => page.glyphs);
  assert.ok(body.length > 1);
  assert.ok(body.every(page => page.glyphs === glyphs));
  assert.match(body.map(page => page.lines.join('\n')).join('\n'), /가나/);
});

test('original-only letters do not apply handwriting to text pages', () => {
  const book = { letters: [{ inclusion: '원본만', text: '가', handwriting: { glyphs: [{ label: '가', data: 'data:image/png;base64,AA==' }] } }] };
  const pages = buildPrintLayout(book, text => [...text].length).pages;
  assert.ok(pages.filter(page => page.type === 'text').every(page => !page.glyphs));
});

test('an approved imported handwriting image is included as an image with its placement', () => {
  const data = 'data:image/png;base64,AA==';
  const book = { letters: [{ type: '일반 사진', title: '가져온 손글씨 이미지', inclusion: '원본만', files: [{ data }], imageScale: 65, imageX: 25, imageY: 75, handwritingLine: { source: 'user-imported' } }] };
  const layout = buildPrintLayout(book, text => [...text].length);
  assert.deepEqual(layout.pages.find(page => page.type === 'image'), { type: 'image', src: data, label: '가져온 손글씨 이미지', scale: 65, x: 25, y: 75 });
  assert.deepEqual(layout.errors, []);
});

test('AI generated handwriting is identified in print layout', () => {
  const data = 'data:image/png;base64,AA==';
  const book = { letters: [{ inclusion: '원본만', files: [{ data }], handwritingLine: { source: 'ai-generated' } }] };
  const page = buildPrintLayout(book, text => [...text].length).pages.find(value => value.type === 'image');
  assert.equal(page.label, 'AI 생성 손글씨 이미지');
  assert.equal(page.src, data);
});
