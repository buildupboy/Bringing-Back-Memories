export const LETTER_MAX_LINES = 5;
export const LETTER_RECOMMENDED_WIDTH = 24;

// Keep every input character, including spaces and explicit empty paragraphs.
export function splitHandwritingLetter(input, width = LETTER_RECOMMENDED_WIDTH) {
  const text = String(input || '').replace(/\r\n?/g, '\n');
  if (!Number.isInteger(width) || width < 1 || width > 30) throw new Error('줄 길이를 확인해 주세요.');
  const lines = [];
  for (const paragraph of text.split('\n')) {
    if (!paragraph.trim()) { lines.push({ text: paragraph, blank: true }); continue; }
    let rest = paragraph;
    while (Array.from(rest).length > width) {
      const chars = Array.from(rest);
      let end = width;
      for (let i = width - 1; i > 0; i--) if (/\s/u.test(chars[i])) { end = i + 1; break; }
      const part = chars.slice(0, end).join('');
      lines.push({ text: part, blank: !part.trim() });
      rest = chars.slice(end).join('');
    }
    if (rest) lines.push({ text: rest, blank: false });
  }
  return lines;
}

export const PAPER_SIZES = Object.freeze({ a4: [210, 297], a5: [148, 210], postcard: [100, 148], auto: [148, 210] });
export function paginateHandwriting(items, { width, height, marginX, marginY, fontHeight, lineGap, paragraphGap }) {
  const pages = []; let page = [], y = marginY, pending = 0;
  for (const item of items) {
    if (item.blank) { if (page.length) pending += paragraphGap; continue; }
    const scale = Math.min(fontHeight / item.height, (width - 2 * marginX) / item.width);
    const h = item.height * scale, w = item.width * scale;
    if (h > height - 2 * marginY || width <= 2 * marginX) throw new Error('편지지에 글씨를 배치할 공간이 부족해요.');
    if (page.length && y + pending + h > height - marginY) { pages.push(page); page = []; y = marginY; pending = 0; }
    y += pending; pending = 0;
    page.push({ ...item, x: marginX, y, renderWidth: w, renderHeight: h, scale }); y += h + lineGap;
  }
  if (page.length) pages.push(page);
  return pages;
}

export async function composeHandwritingPages(lines, options = {}) {
  const { fontHeight = 68, lineGap = 36, margin = 100, marginX = margin, marginY = margin, paragraphGap = 40, paperSize = 'a5', paperDesign = 'white' } = options;
  const [mmWidth, mmHeight] = PAPER_SIZES[paperSize] || PAPER_SIZES.a5;
  const width = Math.round(mmWidth * 1400 / 148), height = Math.round(mmHeight * 1980 / 210);
  const items = [];
  for (const line of lines) {
    if (line.blank) { items.push({ blank: true }); continue; }
    if (!line.image) throw new Error('완성되지 않은 줄이 있어요.');
    const img = new Image(); img.src = line.image; await img.decode();
    const source = document.createElement('canvas'); source.width = img.naturalWidth; source.height = img.naturalHeight;
    const sc = source.getContext('2d', { willReadFrequently: true }); sc.drawImage(img, 0, 0);
    const pixels = sc.getImageData(0, 0, source.width, source.height); let left = source.width, right = -1, top = source.height, bottom = -1;
    for (let py = 0; py < source.height; py++) for (let px = 0; px < source.width; px++) {
      const k = (py * source.width + px) * 4, a = pixels.data[k + 3] / 255;
      const ink = (255 - Math.min(pixels.data[k], pixels.data[k + 1], pixels.data[k + 2])) * a;
      if (ink > 18) { left = Math.min(left, px); right = Math.max(right, px); top = Math.min(top, py); bottom = Math.max(bottom, py); }
      pixels.data[k + 3] = Math.round(a * Math.max(0, 255 - Math.min(pixels.data[k], pixels.data[k + 1], pixels.data[k + 2])));
      pixels.data[k] = 0; pixels.data[k + 1] = 0; pixels.data[k + 2] = 0;
    }
    if (right < left) throw new Error('빈 손글씨 이미지가 있어요. 해당 줄을 다시 생성해 주세요.');
    sc.putImageData(pixels, 0, 0);
    left = Math.max(0, left - 3); right = Math.min(source.width - 1, right + 3); top = Math.max(0, top - 3); bottom = Math.min(source.height - 1, bottom + 3);
    items.push({ source, left, top, width: right - left + 1, height: bottom - top + 1 });
  }
  const layouts = paginateHandwriting(items, { width, height, marginX, marginY, fontHeight, lineGap, paragraphGap });
  if (!layouts.length) throw new Error('생성된 글자가 없어요.');
  return layouts.map((page, index) => {
    const usedHeight = Math.ceil(page.at(-1).y + page.at(-1).renderHeight + marginY);
    const pageHeight = paperSize === 'auto' ? Math.min(height, usedHeight) : height;
    const make = (transparent, compact = false) => {
      const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = compact ? usedHeight : pageHeight;
      const ctx = canvas.getContext('2d');
      if (!transparent) {
        ctx.fillStyle = paperDesign === 'ivory' ? '#fff9e8' : '#fff'; ctx.fillRect(0, 0, width, canvas.height);
        if (paperDesign === 'lined') { ctx.strokeStyle = '#d9dde3'; ctx.lineWidth = 2; for (let y = marginY + fontHeight + 8; y < canvas.height - marginY; y += fontHeight + lineGap) { ctx.beginPath(); ctx.moveTo(marginX, y); ctx.lineTo(width - marginX, y); ctx.stroke(); } }
      }
      for (const p of page) ctx.drawImage(p.source, p.left, p.top, p.width, p.height, p.x, p.y, p.renderWidth, p.renderHeight);
      return canvas.toDataURL('image/png');
    };
    return { name: `handwritten-letter-${index + 1}.png`, type: 'image/png', data: make(false), compact: make(false, true), transparent: make(true, true), reduced: page.some(p => p.renderHeight < fontHeight * 0.7) };
  });
}

export async function composeHandwritingPage(lines, options = {}) { return (await composeHandwritingPages(lines, options))[0]; }
