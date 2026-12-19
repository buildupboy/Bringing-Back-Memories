// 실제 인쇄 규격이 정해지기 전까지 쓰는 편집용 옵션이다.
export const ALBUM_SIZES = [
  { id: 'square', label: '정사각형', ratio: '1 : 1', description: '가족·여행 사진을 균형 있게 담아요.' },
  { id: 'portrait', label: '세로형', ratio: '3 : 4', description: '인물 사진과 긴 이야기에 어울려요.' },
  { id: 'landscape', label: '가로형', ratio: '4 : 3', description: '풍경과 단체 사진을 넓게 보여줘요.' },
];

export const ALBUM_LAYOUTS = [
  { id: 'one', label: '사진 1장 크게', capacity: 1 },
  { id: 'two', label: '사진 2장 나란히', capacity: 2 },
  { id: 'four', label: '사진 4장 그리드', capacity: 4 },
];

export const ALBUM_PAPERS = [
  { id: 'matte', label: '무광', description: '빛 반사가 적어 차분한 느낌이에요.' },
  { id: 'lustre', label: '반광', description: '은은하게 빛나고 색감이 또렷해 보여요.' },
  { id: 'textured', label: '텍스처', description: '종이결이 느껴지는 질감이에요.' },
];

export const getAlbumPaper = (id) => ALBUM_PAPERS.find((paper) => paper.id === id) ?? ALBUM_PAPERS[0];

export function matchesAlbumLayoutSpec(design, photoIds) {
  const spec = design.generatedSpec;
  return Boolean(spec) && spec.size === design.size && spec.pageCount === design.pageCount
    && spec.photoIds?.length === photoIds.length && photoIds.every((id) => spec.photoIds.includes(id));
}

export const emptySlot = () => ({ photoId: null, crop: { scale: 1, x: 50, y: 50, fit: 'cover' } });

// 실제 인쇄 최소 규격은 아직 정해지지 않았다. 이 값은 사진 배치에만 필요한 페이지 수다.
export const getMinimumAlbumPages = (photoCount) => Math.max(1, Math.ceil(photoCount / 4));

export function validateAlbumSettings(photoCount, pageCount) {
  if (!photoCount) return '앨범에 담을 사진을 먼저 선택해 주세요.';
  if (!Number.isInteger(pageCount) || pageCount < 1 || pageCount > 500) return '내지 페이지 수는 1~500 사이로 입력해 주세요.';
  if (photoCount > pageCount * 4) return `사진 ${photoCount}장을 모두 담으려면 배치용 내지 ${getMinimumAlbumPages(photoCount)}페이지 이상이 필요해요.`;
  return '';
}

export function createAlbumPages(photos, photoInfo, size, pageCount) {
  const error = validateAlbumSettings(photos.length, pageCount);
  if (error) throw new Error(error);
  const ordered = photos.map((photo, index) => ({ photo, index })).sort((a, b) => {
    const aDate = photoInfo[a.photo.id]?.date || '';
    const bDate = photoInfo[b.photo.id]?.date || '';
    if (aDate && bDate) return aDate.localeCompare(bDate) || a.index - b.index;
    if (aDate) return -1;
    if (bDate) return 1;
    return a.index - b.index;
  }).map(({ photo }) => photo);
  let cursor = 0;
  const pages = Array.from({ length: pageCount }, (_, index) => {
    const remaining = ordered.length - cursor;
    const pagesLeft = pageCount - index;
    const minimum = Math.max(0, remaining - (pagesLeft - 1) * 4);
    let count = Math.min(4, Math.max(minimum, Math.ceil(remaining / pagesLeft)));
    const first = ordered[cursor];
    if (count === 2 && minimum <= 1 && size === 'portrait' && first?.height > first?.width) count = 1;
    const layout = count <= 1 ? 'one' : count === 2 ? 'two' : 'four';
    const capacity = ALBUM_LAYOUTS.find((item) => item.id === layout).capacity;
    const slots = Array.from({ length: capacity }, (_, slotIndex) => {
      const photo = slotIndex < count ? ordered[cursor + slotIndex] : null;
      return photo ? { photoId: photo.id, crop: { scale: 1, x: 50, y: 50 } } : emptySlot();
    });
    cursor += count;
    return { number: index + 1, layout, slots };
  });
  const coverage = getAlbumCoverage(pages, photos.map((photo) => photo.id));
  if (coverage.missing.length || coverage.duplicates.length || coverage.extra.length) throw new Error('사진 배치 확인에 실패했어요. 기존 사진은 그대로 유지됩니다.');
  return pages;
}

export function getAlbumCoverage(pages, photoIds) {
  const placed = pages.flatMap((page) => page.slots.map((slot) => slot.photoId).filter(Boolean));
  return {
    missing: photoIds.filter((id) => !placed.includes(id)),
    duplicates: placed.filter((id, index) => placed.indexOf(id) !== index),
    extra: placed.filter((id) => !photoIds.includes(id)),
  };
}

export function locatePhoto(pages, photoId) {
  for (let pageIndex = 0; pageIndex < pages.length; pageIndex += 1) {
    const slotIndex = pages[pageIndex].slots.findIndex((slot) => slot.photoId === photoId);
    if (slotIndex !== -1) return { pageIndex, slotIndex };
  }
  return null;
}

export function changePageLayout(pages, pageIndex, layout) {
  const capacity = ALBUM_LAYOUTS.find((item) => item.id === layout)?.capacity;
  const page = pages[pageIndex];
  if (!page || !capacity) return { error: '페이지나 레이아웃을 찾을 수 없어요.' };
  const shrinking = capacity < page.slots.length;
  const available = shrinking ? page.slots.filter((slot) => slot.photoId) : page.slots;
  const slots = Array.from({ length: capacity }, (_, index) => available[index] || emptySlot());
  // 트레이는 사진 원본 목록과 현재 배치를 비교하므로 잘라 낸 사진은 자동으로 미사용 상태가 된다.
  const returnedCount = shrinking ? Math.max(0, available.length - capacity) : 0;
  // 레이아웃을 바꾸면 칸 위치·크기는 새 레이아웃의 기본 격자로 다시 정렬한다. (글상자는 그대로 둔다)
  return { pages: pages.map((item, index) => index === pageIndex ? { ...item, layout, slots, boxes: [] } : item), returnedCount };
}

export function moveAlbumPhoto(pages, source, destination) {
  const sourceSlot = pages[source.pageIndex]?.slots[source.slotIndex];
  const targetSlot = pages[destination.pageIndex]?.slots[destination.slotIndex];
  if (!sourceSlot?.photoId || !targetSlot) return { error: '이동할 사진이나 위치를 다시 선택해 주세요.' };
  if (source.pageIndex === destination.pageIndex && source.slotIndex === destination.slotIndex) return { error: '현재 위치와 다른 칸을 선택해 주세요.' };
  const next = pages.map((page) => ({ ...page, slots: page.slots.map((slot) => ({ ...slot, crop: { ...slot.crop } })), boxes: page.slots.map((_, index) => page.boxes?.[index] || null) }));
  next[destination.pageIndex].slots[destination.slotIndex] = sourceSlot;
  next[source.pageIndex].slots[source.slotIndex] = targetSlot.photoId ? targetSlot : emptySlot();
  // 칸 크기·위치는 사진을 따라간다. (A 를 줄인 뒤 B 와 바꾸면 A 는 줄인 크기 그대로 B 자리로, B 는 B 의 크기로 A 자리로 간다)
  const sourcePage = pages[source.pageIndex];
  const targetPage = pages[destination.pageIndex];
  next[destination.pageIndex].boxes[destination.slotIndex] = carrySlotBox(sourcePage.boxes?.[source.slotIndex], sourcePage.layout, source.slotIndex, targetPage.layout, destination.slotIndex);
  next[source.pageIndex].boxes[source.slotIndex] = carrySlotBox(targetPage.boxes?.[destination.slotIndex], targetPage.layout, destination.slotIndex, sourcePage.layout, source.slotIndex);
  return { pages: next, swapped: !!targetSlot.photoId };
}

export function replaceAlbumPhoto(pages, source, newPhotoId) {
  const target = locatePhoto(pages, newPhotoId);
  if (target) return pages[source.pageIndex]?.slots[source.slotIndex]?.photoId
    ? moveAlbumPhoto(pages, source, target)
    : moveAlbumPhoto(pages, target, source);
  // 아직 어느 칸에도 없는 사진(트레이에 있는 사진)이면 선택한 칸에 넣는다. 칸에 있던 사진은 트레이로 돌아간다.
  if (!pages[source.pageIndex]?.slots[source.slotIndex]) return { error: '사진을 넣을 칸을 먼저 선택해 주세요.' };
  const next = pages.map((page, pageIndex) => (pageIndex === source.pageIndex
    ? { ...page, slots: page.slots.map((slot, slotIndex) => (slotIndex === source.slotIndex ? { photoId: newPhotoId, crop: { scale: 1, x: 50, y: 50, fit: 'cover' } } : slot)) }
    : page));
  return { pages: next, placed: true };
}

// 칸에서 사진을 빼서 트레이로 돌려보낸다. (사진 자체는 앨범에 남는다)
export function removeAlbumPhoto(pages, source) {
  const slot = pages[source.pageIndex]?.slots[source.slotIndex];
  if (!slot?.photoId) return { error: '뺄 사진이 없어요.' };
  return { pages: pages.map((page, pageIndex) => (pageIndex === source.pageIndex
    ? { ...page, slots: page.slots.map((item, slotIndex) => (slotIndex === source.slotIndex ? emptySlot() : item)) }
    : page)) };
}

// ── 칸 위치·크기 ─────────────────────────────────────────────
// 칸 상자(box)는 페이지의 사진 영역(.album-editor__page-slots) 대비 %로 { x, y, w, h } 를 적는다.
// page.boxes[칸 번호] 가 비어 있으면 레이아웃 기본 격자 자리에 촥 붙어 있고, 사용자가 옮기거나 키운 칸만 값이 저장된다.
// 사진을 교환·이동하면 칸의 위치·크기도 사진을 따라간다(carrySlotBox). 트레이에서 새 사진을 넣거나 칸에서 빼면 그 칸의 크기는 그대로다.
export const SLOT_GAP = 3;
export const SLOT_MIN_SIZE = 15;
const HALF = (100 - SLOT_GAP) / 2;
const DEFAULT_SLOT_BOXES = {
  one: [{ x: 0, y: 0, w: 100, h: 100 }],
  two: [{ x: 0, y: 0, w: HALF, h: 100 }, { x: 100 - HALF, y: 0, w: HALF, h: 100 }],
  four: [
    { x: 0, y: 0, w: HALF, h: HALF }, { x: 100 - HALF, y: 0, w: HALF, h: HALF },
    { x: 0, y: 100 - HALF, w: HALF, h: HALF }, { x: 100 - HALF, y: 100 - HALF, w: HALF, h: HALF },
  ],
};
// 끌 때 자석처럼 붙는 기준선: 가장자리·가운데·기본 격자선
export const SLOT_GUIDE_LINES = [0, HALF, 50, 100 - HALF, 100];

export const getDefaultSlotBox = (layout, index) => ({ ...(DEFAULT_SLOT_BOXES[layout]?.[index] || DEFAULT_SLOT_BOXES.one[0]) });
export const getSlotBox = (page, index) => (page?.boxes?.[index] ? { ...page.boxes[index] } : getDefaultSlotBox(page?.layout, index));
export const isSlotBoxCustom = (page, index) => Boolean(page?.boxes?.[index]);

const round1 = (value) => Math.round(value * 10) / 10;
export function sanitizeSlotBox(box) {
  const w = round1(Math.min(100, Math.max(SLOT_MIN_SIZE, Number(box?.w) || 100)));
  const h = round1(Math.min(100, Math.max(SLOT_MIN_SIZE, Number(box?.h) || 100)));
  return { x: round1(Math.min(100 - w, Math.max(0, Number(box?.x) || 0))), y: round1(Math.min(100 - h, Math.max(0, Number(box?.y) || 0))), w, h };
}

const isSameBox = (a, b) => ['x', 'y', 'w', 'h'].every((key) => Math.abs(a[key] - b[key]) < 0.05);

// 사진을 다른 칸으로 옮길 때 칸 상자를 함께 옮긴다. 원래 칸의 기본 자리에서 벗어난 만큼을 새 칸의 기본 자리에 그대로 더해서
// 칸 안에서의 위치(예: 위쪽에 붙여 줄인 모양)가 유지되게 한다. 조정하지 않은 칸(null)은 새 칸의 기본 자리를 따른다.
function carrySlotBox(box, fromLayout, fromIndex, toLayout, toIndex) {
  if (!box) return null;
  const from = getDefaultSlotBox(fromLayout, fromIndex);
  const to = getDefaultSlotBox(toLayout, toIndex);
  const moved = sanitizeSlotBox({ x: to.x + box.x - from.x, y: to.y + box.y - from.y, w: box.w, h: box.h });
  return isSameBox(moved, to) ? null : moved;
}

// box 가 null 이면 그 칸을 기본 격자 자리로 되돌린다.
export function changeSlotBox(pages, pageIndex, slotIndex, box) {
  const page = pages[pageIndex];
  if (!page?.slots[slotIndex]) return { error: '위치를 바꿀 칸을 선택해 주세요.' };
  let safe = box ? sanitizeSlotBox(box) : null;
  const fallback = getDefaultSlotBox(page.layout, slotIndex);
  if (safe && isSameBox(safe, fallback)) safe = null; // 기본 자리와 같으면 기본 상태로 저장
  const boxes = page.slots.map((_, index) => (index === slotIndex ? safe : page.boxes?.[index] || null));
  return { pages: pages.map((item, index) => (index === pageIndex ? { ...item, boxes } : item)) };
}

export function resetPageBoxes(pages, pageIndex) {
  if (!pages[pageIndex]) return { error: '페이지를 찾을 수 없어요.' };
  return { pages: pages.map((item, index) => (index === pageIndex ? { ...item, boxes: [] } : item)) };
}

// ── 페이지 글상자 ────────────────────────────────────────────
// x·y 는 글상자 가운데의 위치(페이지의 %), size·w 는 페이지 너비의 %(cqw)라 미리보기 크기와 상관없이 같은 모양으로 보인다.
export const PAGE_TEXT_LIMIT = 5;
export const PAGE_TEXT_MAX_LENGTH = 120;
export const PAGE_TEXT_SIZE = { min: 2, max: 12, default: 4 };

export function sanitizePageTexts(texts, fontIds = []) {
  if (!Array.isArray(texts)) return [];
  const clampPercent = (n) => round1(Math.min(100, Math.max(0, Number(n) || 0)));
  return texts.slice(0, PAGE_TEXT_LIMIT).map((item, index) => ({
    id: String(item?.id || `text-${index}`),
    text: String(item?.text ?? '').slice(0, PAGE_TEXT_MAX_LENGTH),
    x: clampPercent(item?.x ?? 50),
    y: clampPercent(item?.y ?? 50),
    size: round1(Math.min(PAGE_TEXT_SIZE.max, Math.max(PAGE_TEXT_SIZE.min, Number(item?.size) || PAGE_TEXT_SIZE.default))),
    font: fontIds.includes(item?.font) ? item.font : null,
    w: item?.w == null ? null : round1(Math.min(100, Math.max(8, Number(item.w) || 8))),
  }));
}

export function changePageTexts(pages, pageIndex, texts, fontIds) {
  if (!pages[pageIndex]) return { error: '페이지를 찾을 수 없어요.' };
  return { pages: pages.map((item, index) => (index === pageIndex ? { ...item, texts: sanitizePageTexts(texts, fontIds) } : item)) };
}

export function changeSlotCrop(pages, pageIndex, slotIndex, crop) {
  const slot = pages[pageIndex]?.slots[slotIndex];
  if (!slot?.photoId) return { error: '표시 영역을 조정할 사진을 선택해 주세요.' };
  const safe = {
    scale: Math.min(2, Math.max(1, Number(crop.scale) || 1)),
    x: Math.min(100, Math.max(0, Number(crop.x) || 0)),
    y: Math.min(100, Math.max(0, Number(crop.y) || 0)),
    fit: crop.fit === 'contain' ? 'contain' : 'cover',
  };
  return { pages: pages.map((page, index) => index === pageIndex ? { ...page, slots: page.slots.map((item, position) => position === slotIndex ? { ...item, crop: safe } : item) } : page) };
}
