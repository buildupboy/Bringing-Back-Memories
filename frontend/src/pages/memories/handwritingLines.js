// Row projection is a first-pass suggestion for dark ink on a light background.
export function findInkLines(data, width, height) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || data.length !== width * height * 4) throw new Error('이미지 크기가 올바르지 않아요.');
  const active = [];
  const minimum = Math.max(2, Math.ceil(width * 0.002));
  for (let y = 0; y < height; y++) {
    let count = 0;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (data[i + 3] > 64 && data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114 < 150) count++;
    }
    active.push(count >= minimum);
  }
  const runs = [];
  for (let y = 0; y < height; y++) {
    if (!active[y]) continue;
    const start = y;
    while (y + 1 < height && active[y + 1]) y++;
    const end = y + 1;
    const last = runs.at(-1);
    if (last && start - last.end <= Math.max(2, Math.round(height * 0.008))) last.end = end;
    else runs.push({ start, end });
  }
  return runs.filter(run => run.end - run.start >= Math.max(3, Math.round(height * 0.005)));
}

export async function extractInkLines(file) {
  const image = new Image();
  image.src = file.data;
  await image.decode();
  const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('사진을 분석할 수 없어요.');
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const lines = findInkLines(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
  if (lines.length > 100) throw new Error('줄을 너무 많이 찾았어요. 사진을 밝게 촬영하거나 직접 영역을 선택해 주세요.');
  return lines.map(({ start, end }, index) => {
    const margin = Math.max(2, Math.round(canvas.height * 0.008));
    const top = Math.max(0, start - margin), bottom = Math.min(canvas.height, end + margin);
    const crop = document.createElement('canvas'); crop.width = canvas.width; crop.height = bottom - top;
    const target = crop.getContext('2d');
    if (!target) throw new Error('사진을 분석할 수 없어요.');
    target.drawImage(canvas, 0, top, canvas.width, bottom - top, 0, 0, canvas.width, bottom - top);
    return { name: `${file.name || '사진'} ${index + 1}번째 줄`, type: 'image/png', data: crop.toDataURL('image/png') };
  });
}

// Candidate boundaries are estimates; separate strokes may be split or adjacent letters merged.
export function findInkColumns(data, width, height) {
  const runs = [];
  let start = -1;
  for (let x = 0; x <= width; x++) {
    let ink = false;
    for (let y = 0; x < width && y < height && !ink; y++) {
      const i = (y * width + x) * 4;
      ink = data[i + 3] > 64 && data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114 < 150;
    }
    if (ink && start < 0) start = x;
    if (!ink && start >= 0) {
      const last = runs.at(-1);
      if (last && start - last.end <= Math.max(2, Math.round(height * 0.16))) last.end = x;
      else runs.push({ start, end: x });
      start = -1;
    }
  }
  return runs;
}

export async function extractGlyphCandidates(file) {
  const image = new Image(); image.src = file.data; await image.decode();
  const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('사진을 분석할 수 없어요.');
  context.drawImage(image, 0, 0);
  const runs = findInkColumns(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
  if (runs.length > 200) throw new Error('영역이 너무 많아요. 직접 선택해 주세요.');
  return runs.map(({ start, end }) => {
    const margin = Math.max(2, Math.round(canvas.height * 0.05));
    const left = Math.max(0, start - margin), right = Math.min(canvas.width, end + margin);
    const crop = document.createElement('canvas'); crop.width = right - left; crop.height = canvas.height;
    const target = crop.getContext('2d'); if (!target) throw new Error('사진을 분석할 수 없어요.');
    target.drawImage(canvas, left, 0, right - left, canvas.height, 0, 0, right - left, canvas.height);
    return { name: '자동으로 찾은 영역', type: 'image/png', data: crop.toDataURL('image/png') };
  });
}
