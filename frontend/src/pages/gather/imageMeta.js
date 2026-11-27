// 업로드 전에 브라우저에서 사진 정보를 뽑는다: 크기 · 작은 썸네일 · 8×8 평균 해시(중복 판정용)
//   원본 파일 업로드(Storage)는 TODO — 지금은 썸네일과 메타데이터만 서버로 보낸다.

const THUMB_SIZE = 360;

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('사진을 읽을 수 없어요'));
    };
    img.src = url;
  });
}

// 8×8 회색조 평균 해시 → 16진수 16자리. 비슷한 사진은 비트 몇 개만 다르다.
function averageHash(img) {
  const canvas = document.createElement('canvas');
  canvas.width = 8;
  canvas.height = 8;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, 8, 8);
  const { data } = ctx.getImageData(0, 0, 8, 8);
  const gray = [];
  for (let i = 0; i < data.length; i += 4) gray.push(data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
  const mean = gray.reduce((a, b) => a + b, 0) / gray.length;
  let bits = 0n;
  for (const g of gray) bits = (bits << 1n) | (g >= mean ? 1n : 0n);
  return bits.toString(16).padStart(16, '0');
}

function thumbnail(img) {
  const scale = Math.min(1, THUMB_SIZE / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.72);
}

// 같은 파일을 다시 골라도 같은 값 → 이어 올리기에서 이미 올린 파일을 건너뛴다
export const clientIdOf = (file) => `${file.name}-${file.size}-${file.lastModified}`.slice(0, 120);

export async function readImageMeta(file) {
  const { img, url } = await loadImage(file);
  try {
    return {
      clientId: clientIdOf(file),
      width: img.naturalWidth,
      height: img.naturalHeight,
      hash: averageHash(img),
      thumbDataUrl: thumbnail(img),
      // 촬영일: EXIF 대신 파일 수정 시각을 쓴다 (TODO: EXIF DateTimeOriginal 읽기)
      takenAt: file.lastModified ? new Date(file.lastModified).toISOString() : null,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

// 기기별 참여자 키 — 회원가입 없이 '내가 올린 사진'을 구분한다
export function getGuestKey() {
  const KEY = 're.guestKey';
  try {
    let key = localStorage.getItem(KEY);
    if (!key) {
      key = crypto.randomUUID().replaceAll('-', '');
      localStorage.setItem(KEY, key);
    }
    return key;
  } catch {
    return crypto.randomUUID().replaceAll('-', '');
  }
}

export function loadSavedName() {
  try {
    return localStorage.getItem('re.uploaderName') ?? '';
  } catch {
    return '';
  }
}

export function saveName(name) {
  try {
    localStorage.setItem('re.uploaderName', name);
  } catch {
    /* 저장이 막힌 브라우저 — 매번 입력 */
  }
}
