export function paginateContentItem(item, makeId) {
  const make = (body = item.body || '', part = 1) => ({
    id: makeId(), itemId: item.id, type: item.type,
    title: part === 1 ? (item.title || '') : `${item.title || '계속'} (${part})`,
    body, image: item.image || '', elements: [], sourceId: item.sourceId || null, content: part === 1 ? item.content || null : null,
  });
  if (!['recipe', 'letter', 'text'].includes(item.type) || (item.body || '').length <= 650) {
    const pages = [make()];
    for (const [index, image] of (item.attachments || []).entries()) {
      pages.push({ id: makeId(), itemId: item.id, type: item.type, title: `${item.title || '원본'} · 이미지 ${index + 1}`, body: '', image, elements: [], sourceId: item.sourceId || null, content: null });
    }
    return pages;
  }
  const text = String(item.body);
  const chunks = [];
  for (let start = 0; start < text.length;) {
    let end = Math.min(text.length, start + 650);
    if (end < text.length) {
      const boundary = text.lastIndexOf(' ', end);
      if (boundary > start + 300) end = boundary + 1;
    }
    chunks.push(text.slice(start, end));
    start = end;
  }
  const pages = chunks.map((body, index) => make(body, index + 1));
  for (const [index, image] of (item.attachments || []).entries()) {
    pages.push({ id: makeId(), itemId: item.id, type: item.type, title: `${item.title || '원본'} · 이미지 ${index + 1}`, body: '', image, elements: [], sourceId: item.sourceId || null, content: null });
  }
  return pages;
}

export function moveContentGroup(pages, items, pageIndex, direction) {
  const current = pages[pageIndex];
  if (!current || ![-1, 1].includes(direction)) return { pages, items };
  const groupId = current.itemId;
  const group = pages.filter((page) => page.itemId === groupId);
  const remaining = pages.filter((page) => page.itemId !== groupId);
  const first = pages.findIndex((page) => page.itemId === groupId);
  const neighborIndex = direction < 0 ? first - 1 : first + group.length;
  if (neighborIndex < 0 || neighborIndex >= pages.length) return { pages, items };
  const neighborId = pages[neighborIndex]?.itemId;
  if (!neighborId) return { pages, items };
  const target = remaining.findIndex((page) => page.itemId === neighborId);
  const insertAt = direction < 0 ? target : target + remaining.filter((page) => page.itemId === neighborId).length;
  const reordered = [...remaining.slice(0, insertAt), ...group, ...remaining.slice(insertAt)];
  const ids = [...new Set(reordered.map((page) => page.itemId))];
  const byId = new Map(items.map((item) => [item.id, item]));
  return { pages: reordered, items: ids.map((id) => byId.get(id)).filter(Boolean) };
}

export function estimateIntegratedBook(pageCount, { cover = 'hard', paper = 'matte' } = {}) {
  const pages = Math.max(0, Math.floor(Number(pageCount) || 0));
  const coverDelta = { hard: 0, soft: -4000, cloth: 6000 }[cover] ?? 0;
  const paperDelta = paper === 'cream' ? 4000 : 0;
  return Math.max(0, 34900 + Math.max(0, pages - 20) * 800 + coverDelta + paperDelta);
}
