export function bookPageCursor(spreadIndex, side = 'left') {
  return spreadIndex > 0 ? spreadIndex * 2 - (side === 'right' ? 0 : 1) : 0;
}

export function getBookReadingPosition(cursor, spreadCount, mode) {
  const last = Math.max(0, (spreadCount - 1) * 2);
  const page = Math.max(0, Math.min(cursor, last));
  const spreadIndex = Math.ceil(page / 2);
  const side = mode === 'single' && page > 0 ? (page % 2 === 1 ? 'left' : 'right') : undefined;
  return {
    page,
    spreadIndex,
    side,
    label: page === 0 ? '표지' : side ? `${page + 1}쪽` : `${spreadIndex * 2}–${spreadIndex * 2 + 1}쪽`,
    hasPrevious: page > 0,
    hasNext: mode === 'single' ? page < last : spreadIndex < spreadCount - 1,
  };
}

export function turnBookPage(position, direction, mode) {
  return mode === 'single' ? position.page + direction : bookPageCursor(position.spreadIndex + direction);
}
