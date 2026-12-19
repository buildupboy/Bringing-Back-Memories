// 인쇄 해상도 점검. 사진 픽셀 수와 칸에 인쇄될 크기로 "예상 dpi"를 계산한다.
// ⚠ 실제 인쇄 판형·여백이 확정되기 전의 기준값이다. 확정되면 아래 두 표만 바꾸면 된다.
//   PAGE_INCHES: 판형별 내지 가로×세로(인치).  SLOT_FRACTION: 레이아웃별 칸이 내지에서 차지하는 비율(여백·캡션 제외).
const PAGE_INCHES = {
  square: [8.27, 8.27],
  portrait: [5.83, 8.27],
  landscape: [8.27, 5.83],
};
const SLOT_FRACTION = {
  one: [0.88, 0.76],
  two: [0.43, 0.76],
  four: [0.43, 0.36],
};

// 인쇄 품질 기준: 200dpi 이상 좋음, 150dpi 이상 보통, 그 아래는 낮음(흐리게 보일 수 있음)
export const DPI_GOOD = 200;
export const DPI_LOW = 150;

// box 를 넘기면(칸 위치·크기를 조정한 경우) 사진 영역 전체(1장 레이아웃 칸) 대비 칸 크기로 계산한다.
export function getSlotDpi(photo, { layout, size, crop, box }) {
  if (!photo?.width || !photo?.height) return null;
  const [pageW, pageH] = PAGE_INCHES[size] || PAGE_INCHES.square;
  const [fractionW, fractionH] = box
    ? [SLOT_FRACTION.one[0] * (box.w / 100), SLOT_FRACTION.one[1] * (box.h / 100)]
    : SLOT_FRACTION[layout] || SLOT_FRACTION.four;
  const slotW = pageW * fractionW;
  const slotH = pageH * fractionH;
  // 꽉 채우기는 칸을 덮도록 크게, 전체 보이기는 칸 안에 들어가도록 작게 인쇄된다.
  const inchesPerPixel = crop?.fit === 'contain'
    ? Math.min(slotW / photo.width, slotH / photo.height)
    : Math.max(slotW / photo.width, slotH / photo.height);
  const zoom = crop?.scale || 1;
  return Math.round(1 / (inchesPerPixel * zoom));
}

// level: 'good' | 'medium' | 'low' | 'unknown'
export function getSlotQuality(photo, context) {
  const dpi = getSlotDpi(photo, context);
  if (dpi === null) return { level: 'unknown', dpi: null };
  return { level: dpi >= DPI_GOOD ? 'good' : dpi >= DPI_LOW ? 'medium' : 'low', dpi };
}

export function describeQuality({ level, dpi }) {
  if (level === 'low') return `예상 해상도 약 ${dpi}dpi · 인쇄하면 흐리게 보일 수 있어요. 더 작은 칸(사진 수가 많은 레이아웃)에 넣거나 확대를 줄여 보세요.`;
  if (level === 'medium') return `예상 해상도 약 ${dpi}dpi · 무난하게 인쇄돼요.`;
  if (level === 'good') return `예상 해상도 약 ${dpi}dpi · 선명하게 인쇄돼요.`;
  return '사진 크기를 알 수 없어 해상도를 확인하지 못했어요.';
}

// 앨범 전체에서 해상도가 낮은 칸을 센다.
export function countLowResolution(pages, photos, size) {
  let count = 0;
  pages.forEach((page) => page.slots.forEach((slot, index) => {
    if (!slot.photoId) return;
    const photo = photos.find((item) => item.id === slot.photoId);
    if (getSlotQuality(photo, { layout: page.layout, size, crop: slot.crop, box: page.boxes?.[index] || null }).level === 'low') count += 1;
  }));
  return count;
}
