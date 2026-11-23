// 손글씨 메모 사진 보정: 기울기 · 테두리(종이만 남기기) · 색상·그림자.
// 전부 브라우저에서 처리한다. 원본 파일은 그대로 두고, 보정본은 새 이미지로 만든다.
import { useEffect, useState } from 'react';

export const DEFAULT_FIX = { 테두리: true, 기울기: true, '색상·그림자': true, '원본 그대로': false };

const MAX_SIDE = 1600; // 보정본 긴 변. 화면·미리보기용으로 충분하고 휴대폰에서도 빠르다

const isRaw = (fix) => Boolean(fix['원본 그대로']);
export const fixKey = (fix) => (isRaw(fix) ? 'raw' : ['테두리', '기울기', '색상·그림자'].map((k) => (fix[k] ? 1 : 0)).join(''));

function toCanvas(src, w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d', { willReadFrequently: true }).drawImage(src, 0, 0, w, h);
  return c;
}

// 작은 회색조 이미지 { w, h, g: Uint8Array }
function grayOf(canvas, maxSide) {
  const s = Math.min(1, maxSide / Math.max(canvas.width, canvas.height));
  const w = Math.max(1, Math.round(canvas.width * s));
  const h = Math.max(1, Math.round(canvas.height * s));
  const small = toCanvas(canvas, w, h);
  const d = small.getContext('2d').getImageData(0, 0, w, h).data;
  const g = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i += 1) g[i] = (d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114) | 0;
  return { w, h, g };
}

// 큰 점(종이)과 어두운 점(글씨) 가르는 기준값 (Otsu)
function otsu(g) {
  const hist = new Array(256).fill(0);
  for (let i = 0; i < g.length; i += 1) hist[g[i]] += 1;
  const total = g.length;
  let sum = 0;
  for (let t = 0; t < 256; t += 1) sum += t * hist[t];
  let sumB = 0;
  let wB = 0;
  let best = 0;
  let thr = 128;
  for (let t = 0; t < 256; t += 1) {
    wB += hist[t];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const v = wB * wF * (mB - mF) ** 2;
    if (v > best) { best = v; thr = t; }
  }
  return thr;
}

// 종이/배경 경계 기준값: Otsu 로 두 덩어리를 나눈 뒤, 그림자 진 종이도 종이로 치도록 배경 쪽으로 30% 지점으로 낮춘다
function paperThreshold(g) {
  const t = otsu(g);
  let ds = 0; let dn = 0; let bs = 0; let bn = 0;
  for (let i = 0; i < g.length; i += 1) { if (g[i] < t) { ds += g[i]; dn += 1; } else { bs += g[i]; bn += 1; } }
  if (!dn || !bn) return t;
  const dm = ds / dn; const bm = bs / bn;
  return dm + (bm - dm) * 0.3;
}

// 글줄이 가장 또렷하게 가로로 눕는 각도(도)를 찾는다 (±12°, 0.5° 단위)
export function detectSkew(canvas) {
  const { w, h, g } = grayOf(canvas, 360);
  const thr = paperThreshold(g);
  // 글씨 = 주변이 종이처럼 밝은데 그 점만 눈에 띄게 어두운 점. (책상 같은 어두운 배경은 주변도 어두워서 빠진다)
  const integ = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y += 1) {
    let row = 0;
    for (let x = 0; x < w; x += 1) {
      row += g[y * w + x];
      integ[(y + 1) * (w + 1) + x + 1] = integ[y * (w + 1) + x + 1] + row;
    }
  }
  const r = Math.max(4, Math.round(Math.min(w, h) / 25));
  const pts = [];
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const x0 = Math.max(0, x - r); const x1 = Math.min(w, x + r + 1);
      const y0 = Math.max(0, y - r); const y1 = Math.min(h, y + r + 1);
      const mean = (integ[y1 * (w + 1) + x1] - integ[y0 * (w + 1) + x1] - integ[y1 * (w + 1) + x0] + integ[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
      if (mean > thr && g[y * w + x] < mean * 0.7) pts.push(x - w / 2, y - h / 2);
    }
  }
  const n = pts.length / 2;
  if (n < 60 || n > w * h * 0.4) return 0;
  let bestA = 0;
  let bestS = -1;
  const bins = h * 2;
  for (let a = -12; a <= 12; a += 0.5) {
    const rad = (a * Math.PI) / 180;
    const sin = Math.sin(rad);
    const cos = Math.cos(rad);
    const hist = new Float32Array(bins + 2);
    for (let i = 0; i < pts.length; i += 2) {
      const y = Math.round(-pts[i] * sin + pts[i + 1] * cos + h);
      if (y >= 0 && y <= bins) hist[y] += 1;
    }
    let s = 0;
    for (let i = 1; i < hist.length; i += 1) s += (hist[i] - hist[i - 1]) ** 2; // 줄이 또렷할수록 커진다
    if (s > bestS) { bestS = s; bestA = a; }
  }
  return bestA;
}

function edgeColor(canvas) {
  const s = toCanvas(canvas, 24, 24).getContext('2d').getImageData(0, 0, 24, 24).data;
  let r = 0; let g = 0; let b = 0; let n = 0;
  for (let y = 0; y < 24; y += 1) {
    for (let x = 0; x < 24; x += 1) {
      if (x === 0 || y === 0 || x === 23 || y === 23) { const i = (y * 24 + x) * 4; r += s[i]; g += s[i + 1]; b += s[i + 2]; n += 1; }
    }
  }
  return `rgb(${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)})`;
}

function rotate(canvas, deg) {
  const rad = (deg * Math.PI) / 180;
  const w = canvas.width;
  const h = canvas.height;
  const nw = Math.ceil(Math.abs(w * Math.cos(rad)) + Math.abs(h * Math.sin(rad)));
  const nh = Math.ceil(Math.abs(w * Math.sin(rad)) + Math.abs(h * Math.cos(rad)));
  const out = document.createElement('canvas');
  out.width = nw;
  out.height = nh;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = edgeColor(canvas); // 돌리면서 생기는 모서리 빈 곳은 사진 가장자리 색(책상·배경)으로 채운다
  ctx.fillRect(0, 0, nw, nh);
  ctx.translate(nw / 2, nh / 2);
  ctx.rotate(rad);
  ctx.drawImage(canvas, -w / 2, -h / 2);
  return out;
}

// 종이(밝은 영역)만 남기고 바깥 배경을 자른다. 종이를 못 찾으면 그대로 둔다.
function cropToPaper(canvas) {
  const { w, h, g } = grayOf(canvas, 300);
  const thr = paperThreshold(g);
  const rows = new Float32Array(h);
  const cols = new Float32Array(w);
  let bright = 0;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (g[y * w + x] > thr) { rows[y] += 1; cols[x] += 1; bright += 1; }
    }
  }
  if (bright < w * h * 0.15) return canvas;
  const need = (arr, len) => Math.max(2, len * 0.35);
  const find = (arr, len) => {
    let a = 0;
    let b = arr.length - 1;
    while (a < b && arr[a] < need(arr, len)) a += 1;
    while (b > a && arr[b] < need(arr, len)) b -= 1;
    return [a, b];
  };
  let [y0, y1] = find(rows, w);
  let [x0, x1] = find(cols, h);
  const frac = ((x1 - x0 + 1) * (y1 - y0 + 1)) / (w * h);
  if (frac > 0.97 || frac < 0.25) return canvas; // 이미 꽉 찼거나 엉뚱한 곳을 찾은 경우
  const mx = Math.round(w * 0.012);
  const my = Math.round(h * 0.012);
  // 경계의 어두운 띠가 남지 않게 살짝 안쪽으로 자른다
  x0 = Math.min(x1 - 1, x0 + mx); x1 = Math.max(x0 + 1, x1 - mx);
  y0 = Math.min(y1 - 1, y0 + my); y1 = Math.max(y0 + 1, y1 - my);
  const sx = canvas.width / w;
  const sy = canvas.height / h;
  const cw = Math.round((x1 - x0 + 1) * sx);
  const ch = Math.round((y1 - y0 + 1) * sy);
  const out = document.createElement('canvas');
  out.width = cw;
  out.height = ch;
  out.getContext('2d', { willReadFrequently: true }).drawImage(canvas, Math.round(x0 * sx), Math.round(y0 * sy), cw, ch, 0, 0, cw, ch);
  return out;
}

// 그림자·누런 얼룩을 고르게: 종이 색을 칸별로 추정해 나누고, 흰색 쪽으로 살짝만 밀어준다 (옛 메모 색이 너무 하얘지지 않게)
function evenLight(canvas) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const cell = Math.max(16, Math.round(Math.max(w, h) / 40));
  const gw = Math.ceil(w / cell);
  const gh = Math.ceil(h / cell);
  const bg = new Float32Array(gw * gh * 3);
  const sample = [];
  for (let cy = 0; cy < gh; cy += 1) {
    for (let cx = 0; cx < gw; cx += 1) {
      for (let ch = 0; ch < 3; ch += 1) {
        sample.length = 0;
        const yEnd = Math.min(h, (cy + 1) * cell);
        const xEnd = Math.min(w, (cx + 1) * cell);
        for (let y = cy * cell; y < yEnd; y += 2) {
          for (let x = cx * cell; x < xEnd; x += 2) sample.push(d[(y * w + x) * 4 + ch]);
        }
        sample.sort((a, b) => a - b);
        bg[(cy * gw + cx) * 3 + ch] = sample[Math.floor(sample.length * 0.9)] || 255; // 종이는 칸에서 밝은 쪽, 글씨는 어두운 쪽
      }
    }
  }
  // 전체 종이 색 평균 → 흰색 쪽으로 45% 밀어 목표색으로
  const mean = [0, 0, 0];
  for (let i = 0; i < gw * gh; i += 1) for (let ch = 0; ch < 3; ch += 1) mean[ch] += bg[i * 3 + ch] / (gw * gh);
  const target = mean.map((m) => m + (255 - m) * 0.45);
  for (let y = 0; y < h; y += 1) {
    const fy = Math.min(gh - 1, Math.max(0, y / cell - 0.5));
    const y0 = Math.floor(fy);
    const y1 = Math.min(gh - 1, y0 + 1);
    const ty = fy - y0;
    for (let x = 0; x < w; x += 1) {
      const fx = Math.min(gw - 1, Math.max(0, x / cell - 0.5));
      const x0 = Math.floor(fx);
      const x1 = Math.min(gw - 1, x0 + 1);
      const tx = fx - x0;
      const p = (y * w + x) * 4;
      for (let ch = 0; ch < 3; ch += 1) {
        const a = bg[(y0 * gw + x0) * 3 + ch] * (1 - tx) + bg[(y0 * gw + x1) * 3 + ch] * tx;
        const b = bg[(y1 * gw + x0) * 3 + ch] * (1 - tx) + bg[(y1 * gw + x1) * 3 + ch] * tx;
        const local = Math.max(40, a * (1 - ty) + b * ty);
        const v = (d[p + ch] * target[ch]) / local;
        d[p + ch] = v > 255 ? 255 : v;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

const cache = new Map(); // `${photoId}:${fixKey}` → Promise<Blob>

// 사진 원본(Blob) + 보정 설정 → 보정된 이미지(Blob). 같은 사진·설정은 한 번만 계산한다.
export function fixPhoto(photoId, blobOrUrl, fix) {
  const key = `${photoId}:${fixKey(fix)}`;
  if (cache.has(key)) return cache.get(key);
  const job = (async () => {
    const blob = typeof blobOrUrl === 'string' ? await (await fetch(blobOrUrl)).blob() : blobOrUrl;
    if (isRaw(fix)) return blob;
    const bmp = await createImageBitmap(blob);
    const s = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    let c = toCanvas(bmp, Math.round(bmp.width * s), Math.round(bmp.height * s));
    bmp.close?.();
    if (fix['기울기']) {
      const a = detectSkew(c);
      if (Math.abs(a) >= 0.5) c = rotate(c, -a); // 글줄이 a 도(시계 방향) 기울었으면 반대로 돌려 펴 준다
    }
    if (fix['테두리']) c = cropToPaper(c);
    if (fix['색상·그림자']) c = evenLight(c);
    return new Promise((resolve) => c.toBlob((b) => resolve(b ?? blob), 'image/jpeg', 0.9));
  })();
  cache.set(key, job);
  job.catch(() => cache.delete(key));
  return job;
}

// 사진 목록의 보정본 주소 { [id]: url }. 보정 중이거나 실패한 사진은 값이 없다.
export function useFixedUrls(photos, fix) {
  const [urls, setUrls] = useState({});
  const sig = photos.map((p) => p.id).join(',') + fixKey(fix);
  useEffect(() => {
    let alive = true;
    const made = [];
    setUrls({});
    photos.forEach((p) => {
      fixPhoto(p.id, p.url, fix)
        .then((b) => {
          const u = URL.createObjectURL(b);
          made.push(u);
          if (alive) setUrls((m) => ({ ...m, [p.id]: u }));
        })
        .catch(() => {});
    });
    return () => {
      alive = false;
      made.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps
  return urls;
}

// AI 가 읽을 사진: 긴 변 1600px 이하 JPEG 로 줄여 보낸다 (큰 원본을 그대로 올리지 않는다)
export async function shrinkForAi(blob) {
  const bmp = await createImageBitmap(blob);
  const s = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const c = toCanvas(bmp, Math.round(bmp.width * s), Math.round(bmp.height * s));
  bmp.close?.();
  return new Promise((resolve) => c.toBlob((b) => resolve(b ?? blob), 'image/jpeg', 0.88));
}
