export const BOOK_PHOTO_LAYOUTS = [1, 2, 4];
export const DEFAULT_BOOK_PHOTO_CROP = { x: 50, y: 50, scale: 1, fit: 'cover' };

export function getBookPhotoCapacity(spread) {
  if (spread.template === 'cover' || spread.template === 'cont') return 0;
  if (['photo', 'grid'].includes(spread.template)) {
    if (BOOK_PHOTO_LAYOUTS.includes(spread.photoLayout)) return spread.photoLayout;
    return spread.template === 'grid' ? 4 : 1;
  }
  return 1;
}

export function getBookPhotoSlots(spread, data) {
  const count = getBookPhotoCapacity(spread);
  if (spread.photoSlots) return Array.from({ length: count }, (_, index) => spread.photoSlots[index] ?? null);
  const defaults = data?.photos ?? [];
  return Array.from({ length: count }, (_, index) => {
    const photo = index === 0 && spread.photo ? spread.photo
      : spread.template === 'memo' ? defaults.find((item) => item.src === data?.memo) : defaults[index];
    return photo ? { id: photo.id } : null;
  });
}

export function resizeBookPhotoSlots(spread, next, data) {
  const prior = getBookPhotoSlots(spread, data);
  const count = getBookPhotoCapacity(next);
  const ordered = count < prior.length ? prior.filter(Boolean) : prior;
  return Array.from({ length: count }, (_, index) => ordered[index] ?? null);
}

export function swapBookPhotoSlots(spreads, source, destination, dataOf) {
  if (source.id === destination.id && source.slot === destination.slot) return null;
  const from = spreads.find((spread) => spread.id === source.id);
  const to = spreads.find((spread) => spread.id === destination.id);
  if (!from || !to) return null;
  const fromSlots = getBookPhotoSlots(from, dataOf(from.recipe));
  const toSlots = from === to ? fromSlots : getBookPhotoSlots(to, dataOf(to.recipe));
  if (!fromSlots[source.slot] || toSlots[destination.slot] === undefined) return null;
  const swapped = Boolean(toSlots[destination.slot]);
  [fromSlots[source.slot], toSlots[destination.slot]] = [toSlots[destination.slot], fromSlots[source.slot]];
  return {
    swapped,
    spreads: spreads.map((spread) => {
      if (spread === from) return { ...spread, photoSlots: fromSlots };
      if (spread === to) return { ...spread, photoSlots: toSlots };
      return spread;
    }),
  };
}
