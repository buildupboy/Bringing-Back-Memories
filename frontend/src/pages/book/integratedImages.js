// 주문 요청이 서버 한도(약 28MB)를 넘지 않도록, 책에 담긴 사진을 필요한 만큼만 줄인다.
// 처음엔 그대로 보내 보고, 크면 사진 크기·화질을 한 단계씩 낮춰 한도 안에 들어오는 가장 좋은 화질을 쓴다.
export const BOOK_PAYLOAD_LIMIT = 25 * 1024 * 1024;
const STEPS = [{ side: 2000, quality: 0.8 }, { side: 1600, quality: 0.76 }, { side: 1300, quality: 0.72 }, { side: 1050, quality: 0.68 }, { side: 850, quality: 0.62 }];
const SHRINKABLE = /^data:image\/(jpeg|jpg|webp);/;

export const byteSize = (value) => new Blob([JSON.stringify(value)]).size;

async function recode(dataUrl, side, quality) {
  const blob = await (await fetch(dataUrl)).blob();
  const bitmap = await createImageBitmap(blob);
  const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const out = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  if (!out || out.size >= blob.size) return dataUrl; // 더 커지면 원본을 쓴다
  return new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(out); });
}

async function walk(value, step, cache) {
  if (typeof value === 'string') {
    if (!SHRINKABLE.test(value) || value.length < 40000) return value;
    if (!cache.has(value)) cache.set(value, recode(value, step.side, step.quality).catch(() => value));
    return cache.get(value);
  }
  if (Array.isArray(value)) return Promise.all(value.map((entry) => walk(entry, step, cache)));
  if (value && typeof value === 'object') return Object.fromEntries(await Promise.all(Object.entries(value).map(async ([key, entry]) => [key, await walk(entry, step, cache)])));
  return value;
}

// 반환: { book, reduced, size, tooLarge }
export async function fitBookPayload(book, limit = BOOK_PAYLOAD_LIMIT) {
  let size = byteSize(book);
  if (size <= limit) return { book, reduced: false, size, tooLarge: false };
  let current = book;
  for (const step of STEPS) {
    current = await walk(book, step, new Map());
    size = byteSize(current);
    if (size <= limit) return { book: current, reduced: true, size, tooLarge: false };
  }
  return { book: current, reduced: true, size, tooLarge: true };
}
