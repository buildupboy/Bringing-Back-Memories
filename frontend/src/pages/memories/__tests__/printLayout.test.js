import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPrintLayout, imagePlacement, imageScale, PRINT_SPEC, wrapPrintText } from '../printLayout.js';
import { inspectInteriorPdf } from '../pdfInspection.js';
import { PDFDocument, degrees } from 'pdf-lib';

test('편지 사진 크기는 인쇄 페이지에 보존되고 안전한 범위로 제한된다', () => {
  const book = { letters: [{ title: '편지', inclusion: '원본만', imageScale: 65, files: [{ data: 'data:image/png;base64,AA==' }] }] };
  const result = buildPrintLayout(book, text => text.length);
  assert.equal(result.pages.find(page => page.type === 'image').scale, 65);
  assert.equal(imageScale(0), 40);
  assert.equal(imageScale(200), 100);
  assert.equal(imageScale(undefined), 100);
});

test('사진 위치를 페이지 안에 유지하고 인쇄 설정에 보존한다', () => {
  assert.deepEqual(imagePlacement(60, 100, 0), { width: '60%', height: '60%', left: '40%', top: '0%' });
  assert.deepEqual(imagePlacement(60, -10, 200), { width: '60%', height: '60%', left: '0%', top: '40%' });
  const result = buildPrintLayout({ letters: [{ title: '편지', inclusion: '원본만', imageScale: 60, imageX: 100, imageY: 0, files: [{ data: 'data:image/png;base64,AA==' }] }] }, text => text.length);
  const page = result.pages.find(item => item.type === 'image');
  assert.equal(page.x, 100); assert.equal(page.y, 0);
});

test('사진과 이야기는 편지 작성자 정보 없이 출력한다', () => {
  const result = buildPrintLayout({ letters: [
    { type: '일반 사진', title: '가족사진', inclusion: '원본만', files: [{ data: 'data:image/png;base64,AA==' }] },
    { type: '이야기', title: '그날', inclusion: '텍스트만', text: '함께한 하루' },
  ] }, text => text.length);
  const text = result.pages.filter(page => page.type === 'text').flatMap(page => page.lines).join('\n');
  assert.match(text, /가족사진/);
  assert.match(text, /함께한 하루/);
  assert.doesNotMatch(text, /보낸 사람|편지 원문/);
  assert.equal(result.pages.filter(page => page.type === 'image').length, 1);
});

const measure = text => Array.from(text).length * 10;
const image = { data: 'data:image/png;base64,YQ==' };

test('text wrapping keeps explicit line breaks and all graphemes', () => {
  const lines = wrapPrintText('가나다라마\n가족👨‍👩‍👧‍👦', measure, 100);
  assert.equal(lines.join('').replace(/\s/g, ''), '가나다라마가족👨‍👩‍👧‍👦');
  assert.deepEqual(wrapPrintText('가나\n\n다', measure, 100), ['가나', '', '다']);
});

test('interior contains all selected material and pads to 32 pages', () => {
  const book = { letters: [{ title: '제목', author: '엄마', text: '원문', storyBefore: '앞 이야기', storyAfter: '뒤 이야기', files: [image], relatedPhotos: [{ ...image, caption: '사진 설명' }], inclusion: '원본 + 정리본' }] };
  const layout = buildPrintLayout(book, measure);
  assert.equal(layout.pages.length, 32);
  assert.equal(layout.blankPages, 32 - layout.usedPages);
  assert.equal(layout.pages.filter(page => page.type === 'image').length, 2);
  const text = layout.pages.filter(page => page.type === 'text').flatMap(page => page.lines).join('');
  for (const part of ['제목', '엄마', '원문', '앞 이야기', '뒤 이야기', '사진 설명']) assert.ok(text.includes(part));
  assert.deepEqual(layout.errors, []);
});

test('over 32 pages blocks printing without truncating content', () => {
  const book = { letters: [{ title: '긴 편지', inclusion: '원본만', files: Array.from({ length: 32 }, () => image) }] };
  const layout = buildPrintLayout(book, measure);
  assert.equal(layout.usedPages, 33);
  assert.equal(layout.pages.length, 33);
  assert.match(layout.errors[0], /초과/);
});

test('PDF inspection verifies actual page count, sizes and rotation', async () => {
  const pt = mm => mm * 72 / 25.4;
  const pdf = await PDFDocument.create();
  for (let i = 0; i < 32; i++) pdf.addPage([pt(PRINT_SPEC.sheetWidthMm), pt(PRINT_SPEC.sheetHeightMm)]);
  assert.deepEqual((await inspectInteriorPdf(await pdf.save())).issues, []);
  pdf.getPage(0).setRotation(degrees(90));
  assert.equal((await inspectInteriorPdf(await pdf.save())).issues.length, 1);
  pdf.getPage(0).setRotation(degrees(0));
  pdf.getPage(0).setCropBox(0, 0, pt(148), pt(210));
  assert.equal((await inspectInteriorPdf(await pdf.save())).issues.length, 1);
  const bad = await PDFDocument.create();
  bad.addPage([pt(148), pt(210)]);
  assert.equal((await inspectInteriorPdf(await bad.save())).issues.length, 2);
});
