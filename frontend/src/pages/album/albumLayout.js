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
  return { pages: pages.map((item, index) => index === pageIndex ? { ...item, layout, slots } : item), returnedCount };
}

export function moveAlbumPhoto(pages, source, destination) {
  const sourceSlot = pages[source.pageIndex]?.slots[source.slotIndex];
  const targetSlot = pages[destination.pageIndex]?.slots[destination.slotIndex];
  if (!sourceSlot?.photoId || !targetSlot) return { error: '이동할 사진이나 위치를 다시 선택해 주세요.' };
  if (source.pageIndex === destination.pageIndex && source.slotIndex === destination.slotIndex) return { error: '현재 위치와 다른 칸을 선택해 주세요.' };
  const next = pages.map((page) => ({ ...page, slots: page.slots.map((slot) => ({ ...slot, crop: { ...slot.crop } })) }));
  next[destination.pageIndex].slots[destination.slotIndex] = sourceSlot;
  next[source.pageIndex].slots[source.slotIndex] = targetSlot.photoId ? targetSlot : emptySlot();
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
