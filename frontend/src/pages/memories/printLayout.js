import { letterPaper } from './letterPaper.js';
import { isLocalQrUrl } from './letterQr.js';
export const PRINT_SPEC = Object.freeze({ trimWidthMm: 148, trimHeightMm: 210, bleedMm: 5, sheetWidthMm: 158, sheetHeightMm: 220, targetPages: 32, textWidthPx: 420, linesPerPage: 27 });
export function imageScale(value) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(40, Math.min(100, value)) : 100;
}
export function imagePosition(value) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 50;
}
export function imagePlacement(scale, x, y) {
  const size = imageScale(scale);
  return { width: `${size}%`, height: `${size}%`, left: `${(100 - size) * imagePosition(x) / 100}%`, top: `${(100 - size) * imagePosition(y) / 100}%` };
}

function graphemes(value) {
  if (typeof Intl.Segmenter === 'function') return Array.from(new Intl.Segmenter('ko', { granularity: 'grapheme' }).segment(value), part => part.segment);
  return Array.from(value);
}

export function wrapPrintText(value, measure, maxWidth = PRINT_SPEC.textWidthPx) {
  const output = [];
  let line = '';
  for (const char of graphemes(String(value ?? '').replace(/\r\n?/g, '\n').replace(/\t/g, '    '))) {
    if (char === '\n') { output.push(line); line = ''; continue; }
    if (measure(char) > maxWidth) throw new Error('출력 영역보다 넓은 글자가 있어 편집이 필요해요.');
    if (line && measure(line + char) > maxWidth) { output.push(line); line = char; }
    else line += char;
  }
  output.push(line);
  return output;
}

// Creates explicit interior pages; cover is a separate vendor template.
export function buildPrintLayout(book, measure) {
  const pages = [];
  const errors = [];
  const letters = Array.isArray(book?.letters) ? book.letters : [];
  if (!letters.length) errors.push('출력할 편지가 없어요.');
  for (const [index, letter] of letters.entries()) {
    if (letter.qr) {
      if (!letter.qr.data?.startsWith('data:image/png;base64,') || isLocalQrUrl(letter.qr.url)) errors.push(`“${letter.title || 'QR'}”의 주소를 확인해 주세요. 이 기기에서만 열리는 주소는 인쇄할 수 없어요.`);
      else pages.push({ type: 'qr', src: letter.qr.data, label: letter.title || '추억 QR', paper: letterPaper(book, letter) });
      continue;
    }
    let lines = [];
    let currentGlyphs = null;
    const flush = () => { if (lines.length) { pages.push({ type: 'text', lines, glyphs: currentGlyphs, paper: letter.inclusion === '원본만' ? 'white' : letterPaper(book, letter) }); lines = []; } };
    const text = (value, glyphs = null) => {
      if (currentGlyphs !== glyphs) flush();
      currentGlyphs = glyphs;
      const available = new Set((glyphs || []).map(glyph => glyph.label?.normalize('NFC')));
      const measureLine = glyphs ? value => graphemes(value.normalize('NFC')).reduce((width, char) => width + (available.has(char) ? measure('가') : measure(char)), 0) : measure;
      for (const line of wrapPrintText(value, measureLine)) {
        if (lines.length === PRINT_SPEC.linesPerPage) flush();
        lines.push(line);
      }
    };
    const image = (file, label, scale = 100, x = 50, y = 50, paper = null) => {
      flush();
      if (typeof file?.data !== 'string' || !file.data.startsWith('data:image/')) { errors.push(`${label} 이미지를 읽을 수 없어요.`); return; }
      pages.push({ type: 'image', src: file.data, label, scale: imageScale(scale), x: imagePosition(x), y: imagePosition(y), ...(paper ? { paper } : {}) });
    };
    if (letter.type === '일반 사진' || letter.type === '이야기') text(`${letter.title || ''}\n`);
    else text(`${index + 1}번째 편지\n${letter.title || ''}\n보낸 사람: ${letter.author || '미입력'}\n받는 사람: ${letter.recipient || '미입력'}\n날짜: ${letter.date || '미입력'}\n`);
    if (letter.storyBefore?.trim()) text(`편지 앞 이야기\n${letter.storyBefore}\n`);
    if (letter.handwritingPages?.length) letter.handwritingPages.forEach((file, i) => image(file.transparentData ? { ...file, data: file.transparentData } : file, `${index + 1}번째 손글씨 편지 ${i + 1}쪽`, letter.imageScale, letter.imageX, letter.imageY, file.transparentData ? letterPaper(book, letter) : null));
    else if (letter.inclusion !== '텍스트만') (letter.files || []).forEach((file, i) => image(file, letter.handwritingLine?.source === 'ai-generated' ? 'AI 생성 손글씨 이미지' : letter.handwritingLine?.source === 'user-imported' ? '가져온 손글씨 이미지' : `${index + 1}번째 편지 원본 ${i + 1}`, letter.imageScale, letter.imageX, letter.imageY));
    if (!letter.handwritingPages?.length && letter.inclusion !== '원본만' && letter.text?.trim()) {
      text(`${letter.type === '이야기' ? '이야기' : '편지 원문'}\n`);
      text(`${letter.text}\n`, letter.handwriting?.glyphs?.length ? letter.handwriting.glyphs : null);
    }
    (letter.relatedPhotos || []).forEach((photo, i) => { image(photo, `${index + 1}번째 편지 관련 사진 ${i + 1}`); if (photo.caption?.trim()) text(`사진 설명\n${photo.caption}\n`); });
    if (letter.storyAfter?.trim()) text(`편지 뒤 이야기\n${letter.storyAfter}\n`);
    flush();
  }
  const usedPages = pages.length;
  if (usedPages > PRINT_SPEC.targetPages) errors.push(`내지 내용이 ${usedPages}쪽으로 32쪽을 초과해요. 내용을 줄여 주세요.`);
  while (pages.length < PRINT_SPEC.targetPages) pages.push({ type: 'blank' });
  return { pages, usedPages, blankPages: Math.max(0, PRINT_SPEC.targetPages - usedPages), errors };
}
