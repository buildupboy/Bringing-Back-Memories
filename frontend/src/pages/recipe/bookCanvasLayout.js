import { getBookPhotoCapacity } from './bookPhotoLayout.js';

export const BOOK_PAGE_WIDTH = 320;
export const BOOK_PAGE_PAD = 22;
export const NEW_TEXT_FRAME = { x: 18, y: 68, w: 64, h: 20 };
export const TEXT_SCALE = { min: 0.65, max: 1.6 };

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const pct = (x, y, w, h, pageH) => ({ x: x / BOOK_PAGE_WIDTH * 100, y: y / pageH * 100, w: w / BOOK_PAGE_WIDTH * 100, h: h / pageH * 100 });

export function changeBookFrame(frame, dx, dy, resize) {
  if (resize) return { ...frame, w: clamp(frame.w + dx, 12, 100 - frame.x), h: clamp(frame.h + dy, 9, 100 - frame.y) };
  return { ...frame, x: clamp(frame.x + dx, 0, 100 - frame.w), y: clamp(frame.y + dy, 0, 100 - frame.h) };
}

export function getBookFrames(spread, pageH, hasQr = false) {
  const pageW = BOOK_PAGE_WIDTH;
  const pad = BOOK_PAGE_PAD;
  const bodyWidth = pageW - pad * 2;
  const bodyHeight = pageH - pad * 2;
  const rightHeight = bodyHeight - (hasQr ? 36 : 0);
  const box = (x, y, w, h) => pct(x, y, w, h, pageH);
  const text = {};
  let photo = [0, 0, pageW, pageH];
  let photoSide = 'left';
  switch (spread.template) {
    case 'cont':
      text.left = text.right = box(pad, pad + 26, bodyWidth, bodyHeight - 26);
      break;
    case 'steps':
      text.left = box(pad, pad, bodyWidth, bodyHeight - 90);
      text.right = box(pad, pad, bodyWidth, rightHeight);
      photo = [pad, pageH - pad - 78, bodyWidth, 78];
      break;
    case 'quote':
      text.left = box(34, pageH * 0.2, pageW - 68, pageH * 0.6);
      text.right = box(pad, pageH - pad - (hasQr ? 60 : 26), bodyWidth, 26);
      photoSide = 'right';
      photo = [pad, pad, bodyWidth, rightHeight - 36];
      break;
    case 'story':
      text.left = box(pad, pageH * 0.72, bodyWidth, pageH * 0.28 - pad);
      text.right = box(pad, pad, bodyWidth, rightHeight);
      photo = [0, 0, pageW, pageH * 0.68];
      break;
    default: {
      text.right = box(pad, pad, bodyWidth, rightHeight);
      const inset = spread.template === 'grid' ? 14 : spread.template === 'memo' ? 18 : 0;
      photo = [inset, inset, pageW - inset * 2, pageH - inset * 2];
    }
  }
  const count = getBookPhotoCapacity(spread);
  const [x, y, w, h] = photo;
  // 레시피와 사진을 한 쪽에 같이 넣는 배치: 사진은 글 아래 한 줄로 나란히
  const strip = spread.template === 'steps';
  const columns = strip ? count : count > 1 ? 2 : 1;
  const rows = !strip && count > 2 ? 2 : 1;
  const gap = 8;
  const width = (w - gap * (columns - 1)) / columns;
  const height = (h - gap * (rows - 1)) / rows;
  const photos = Array.from({ length: count }, (_, i) => ({
    side: photoSide,
    frame: box(x + (i % columns) * (width + gap), y + Math.floor(i / columns) * (height + gap), width, height),
  }));
  return { text, photos };
}
