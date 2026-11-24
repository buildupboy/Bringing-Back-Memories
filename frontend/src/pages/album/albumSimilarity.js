// 비슷한 사진 찾기: 사진을 9×8 흑백 그림으로 줄여 이웃한 칸의 밝기 차이로 64비트 지문(dHash)을 만든다.
// 크기를 줄이거나 압축하거나 약간 밝기가 달라진 같은 사진은 지문이 거의 같다. 자르거나 회전한 사진은 찾지 못한다.

export const SIMILAR_MAX_DISTANCE = 6; // 지문이 다른 비트 수가 이 이하면 비슷한 사진으로 본다. (엄격하게 시작)

export async function computeSimilarHash(source) {
  if (typeof createImageBitmap !== 'function') return null;
  let bitmap;
  try {
    bitmap = await createImageBitmap(source);
    const canvas = document.createElement('canvas');
    canvas.width = 9;
    canvas.height = 8;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(bitmap, 0, 0, 9, 8);
    const { data } = context.getImageData(0, 0, 9, 8);
    const gray = [];
    for (let i = 0; i < data.length; i += 4) gray.push(data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
    let bits = '';
    for (let y = 0; y < 8; y += 1) for (let x = 0; x < 8; x += 1) bits += gray[y * 9 + x] > gray[y * 9 + x + 1] ? '1' : '0';
    let hex = '';
    for (let i = 0; i < 64; i += 4) hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
    return hex;
  } catch {
    return null; // 읽을 수 없는 사진은 비슷한 사진 비교에서 뺀다.
  } finally {
    bitmap?.close?.();
  }
}

const ONES = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4];
export function hashDistance(a, b) {
  if (!a || !b || a.length !== b.length) return Infinity;
  let distance = 0;
  for (let i = 0; i < a.length; i += 1) distance += ONES[parseInt(a[i], 16) ^ parseInt(b[i], 16)];
  return distance;
}

// 같은 파일(duplicateKey)은 한 장의 대표로 묶어서 비교하고, 서로 비슷한 대표끼리 그룹으로 만든다.
// 반환: [{ key, reps: [사진, ...] }] — reps 는 서로 다른 내용의 대표 사진들
export function getSimilarGroups(photos) {
  const reps = [];
  const seen = new Set();
  photos.forEach((photo) => {
    if (!photo.similarHash || seen.has(photo.duplicateKey)) return;
    seen.add(photo.duplicateKey);
    reps.push(photo);
  });
  const parent = reps.map((_, index) => index);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < reps.length; i += 1) {
    for (let j = i + 1; j < reps.length; j += 1) {
      if (hashDistance(reps[i].similarHash, reps[j].similarHash) <= SIMILAR_MAX_DISTANCE) parent[find(i)] = find(j);
    }
  }
  const groups = new Map();
  reps.forEach((photo, index) => groups.set(find(index), [...(groups.get(find(index)) || []), photo]));
  return [...groups.values()].filter((items) => items.length > 1).map((items) => ({ key: items.map((photo) => photo.duplicateKey).sort().join('|'), reps: items }));
}
