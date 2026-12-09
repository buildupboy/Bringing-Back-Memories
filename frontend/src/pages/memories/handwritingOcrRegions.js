// OCR fields may describe words, not individual syllables. Every crop remains
// unconfirmed: text confidence is not evidence that a cut is correct.
export function estimateCuts(data, width, height, count) {
  if (count < 2 || width < count * 3 || data.length !== width * height * 4) return null;
  const ink = Array(width).fill(0);
  for (let x = 0; x < width; x++) for (let y = 0; y < height; y++) {
    const i = (y * width + x) * 4;
    if (data[i + 3] > 64 && data[i] * .299 + data[i + 1] * .587 + data[i + 2] * .114 < 150) ink[x]++;
  }
  const left = ink.findIndex(n => n), right = ink.findLastIndex(n => n) + 1;
  if (left < 0 || right - left < count * 3) return null;
  const unit = (right - left) / count;
  // Search near each expected position for a low-ink valley; penalise cuts
  // through strokes and implausible widths, never treat a valley as proof.
  let paths = [{ x: left, cost: 0, cuts: [left] }];
  for (let n = 1; n < count; n++) {
    const next = [];
    const min = Math.max(left + n * 3, Math.floor(left + unit * (n - .4)));
    const max = Math.min(right - (count - n) * 3, Math.ceil(left + unit * (n + .4)));
    for (let x = min; x <= max; x++) {
      let best = null;
      for (const prev of paths) {
        if (x - prev.x < Math.max(3, unit * .35)) continue;
        const cost = prev.cost + (ink[x - 1] + ink[x]) / (2 * height) * 5 + Math.abs(x - prev.x - unit) / unit;
        if (!best || cost < best.cost) best = { x, cost, cuts: [...prev.cuts, x] };
      }
      if (best) next.push(best);
    }
    paths = next;
    if (!paths.length) return null;
  }
  paths.sort((a, b) => a.cost + Math.abs(right - a.x - unit) / unit - b.cost - Math.abs(right - b.x - unit) / unit);
  return [...paths[0].cuts, right];
}

export async function cropOcrFields(file, fields, fileIndex) {
  const image = new Image(); image.src = file.data; await image.decode();
  const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('사진을 분석할 수 없어요.');
  ctx.drawImage(image, 0, 0);
  const rows = [];
  for (const field of fields) {
    const chars = Array.from(field.text.normalize('NFC'));
    if (!chars.length || chars.length > 100) continue;
    if (field.vertices.some(v => v.x < 0 || v.y < 0 || v.x > canvas.width || v.y > canvas.height)) continue;
    const x = Math.max(0, Math.floor(Math.min(...field.vertices.map(v => v.x))));
    const y = Math.max(0, Math.floor(Math.min(...field.vertices.map(v => v.y))));
    const right = Math.min(canvas.width, Math.ceil(Math.max(...field.vertices.map(v => v.x))));
    const bottom = Math.min(canvas.height, Math.ceil(Math.max(...field.vertices.map(v => v.y))));
    if (right <= x || bottom <= y) continue;
    const word = document.createElement('canvas'); word.width = right - x; word.height = bottom - y;
    const wordCtx = word.getContext('2d', { willReadFrequently: true });
    if (!wordCtx) throw new Error('사진을 분석할 수 없어요.');
    wordCtx.drawImage(canvas, x, y, word.width, word.height, 0, 0, word.width, word.height);
    const lineImage = { name: 'OCR 영역', type: 'image/png', data: word.toDataURL('image/png') };
    const onlyHangul = chars.every(c => /^[가-힣]$/u.test(c));
    const cuts = !onlyHangul ? null : chars.length === 1 ? [0, word.width] : estimateCuts(wordCtx.getImageData(0, 0, word.width, word.height).data, word.width, word.height, chars.length);
    const candidates = cuts ? chars.map((label, i) => {
      const crop = document.createElement('canvas'); crop.width = cuts[i + 1] - cuts[i]; crop.height = word.height;
      crop.getContext('2d').drawImage(word, cuts[i], 0, crop.width, crop.height, 0, 0, crop.width, crop.height);
      return { name: 'OCR 글자 후보', type: 'image/png', data: crop.toDataURL('image/png'), label, confirmed: false, splitText: label };
    }) : [{ ...lineImage, label: '', confirmed: false, splitText: field.text }];
    rows.push({ fileIndex, lineIndex: rows.length, lineImage, ocrText: field.text, candidates });
  }
  return rows;
}
