// 사진첩을 다 만들고 담은 항목: 사진첩에서 편집한 쪽(배치·글상자 포함)을 그대로 책의 쪽으로 만든다.
export function albumPagesOf(item, makeId) {
  return item.content.albumPages.map((page, index) => ({
    id: makeId(), itemId: item.id, type: 'albumpage', title: index === 0 ? (item.title || '사진첩') : `${item.title || '사진첩'} (${index + 1})`,
    body: '', image: '', elements: [], sourceId: item.sourceId || null, content: null,
    layout: page.layout, slots: page.slots, boxes: page.boxes || [], texts: page.texts || [], photos: page.photos || {},
  }));
}

// 재료·만드는 법이 길면 한 쪽에 몰아 넣거나 스크롤하지 않고 여러 쪽으로 나눈다.
// 화면에서 잰 높이(px) 기준: 쪽 본문 318 − 머리글 87 − 여유, 소제목 48, 재료 한 줄 32, 글 한 줄 18.6.
const RECIPE_PAGE_PX = 318 - 87 - 14;
const RECIPE_SECTION_PX = 48;
const RECIPE_ING_PX = 32;
const RECIPE_LINE_PX = 18.6;
export function splitRecipeContent(content) {
  const ingredients = content?.ingredients || [];
  const steps = (content?.steps || []).filter(Boolean);
  const stepText = (value) => (typeof value === 'string' ? value : value?.t || value?.text || '');
  const ingText = (value) => (Array.isArray(value) ? `${value[0] || ''} ${value[1] || ''}` : `${value?.name || ''} ${value?.amount || ''}`);
  const blocks = [
    ...ingredients.map((value, index) => ({ kind: 'ing', index, value, cost: RECIPE_ING_PX + Math.max(0, Math.ceil(ingText(value).length / 16) - 1) * RECIPE_LINE_PX })),
    ...steps.map((value, index) => ({ kind: 'step', index, value, cost: Math.max(1, Math.ceil(stepText(value).length / 20)) * RECIPE_LINE_PX + 8 })),
  ];
  const parts = [];
  let current = { ingredients: [], steps: [], stepStart: 0, used: 0 };
  for (const block of blocks) {
    const heading = block.kind === 'ing' ? (current.ingredients.length ? 0 : RECIPE_SECTION_PX) : (current.steps.length ? 0 : RECIPE_SECTION_PX);
    if (current.used + heading + block.cost > RECIPE_PAGE_PX && (current.ingredients.length || current.steps.length)) {
      parts.push(current);
      current = { ingredients: [], steps: [], stepStart: block.kind === 'step' ? block.index : steps.length, used: 0 };
    }
    current.used += (block.kind === 'ing' ? (current.ingredients.length ? 0 : RECIPE_SECTION_PX) : (current.steps.length ? 0 : RECIPE_SECTION_PX)) + block.cost;
    if (block.kind === 'ing') current.ingredients.push(block.value); else { if (!current.steps.length) current.stepStart = block.index; current.steps.push(block.value); }
  }
  parts.push(current);
  return parts;
}

export function paginateContentItem(item, makeId) {
  if (Array.isArray(item.content?.albumPages) && item.content.albumPages.length) return albumPagesOf(item, makeId);
  if (item.type === 'recipe' && item.content && (item.content.ingredients || item.content.steps)) {
    const parts = splitRecipeContent(item.content);
    if (parts.length > 1) {
      return parts.map((part, index) => ({
        id: makeId(), itemId: item.id, type: 'recipe', title: index === 0 ? (item.title || '') : `${item.title || '레시피'} (계속)`,
        body: '', image: index === 0 ? item.image || '' : '', elements: [], sourceId: item.sourceId || null,
        content: { ...item.content, ingredients: part.ingredients, steps: part.steps, stepStart: part.stepStart, continued: index > 0 },
      }));
    }
  }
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

// ── 챕터 · 목차 ─────────────────────────────────────────────────────────
// 책에 담은 콘텐츠의 종류(사진첩 · 서간집 · 레시피)마다 챕터가 하나씩 생긴다.
// 텍스트 · QR 쪽은 직전 콘텐츠의 챕터를 따라간다. 챕터 순서는 처음 담은 순서이다.
export const CHAPTER_LABEL = { photo: '사진첩', letter: '서간집', recipe: '레시피' };
export const TOC_ITEM_ID = '__toc';
const TOC_TITLE_LIMIT = 12;

function chapterMap(items) {
  const map = new Map();
  let previous = null;
  for (const item of items) {
    previous = CHAPTER_LABEL[item.type] || previous;
    map.set(item.id, previous);
  }
  return map;
}

// 같은 챕터의 콘텐츠를 모아서 챕터 단위로 배치한다. 챕터 안의 순서는 그대로 둔다.
export function organizeByChapter(items, pages) {
  const chapters = chapterMap(items);
  const order = [...new Set(items.map((item) => chapters.get(item.id)))];
  const sortedItems = order.flatMap((chapter) => items.filter((item) => chapters.get(item.id) === chapter));
  const known = new Set(sortedItems.map((item) => item.id));
  const sortedPages = [
    ...sortedItems.flatMap((item) => pages.filter((page) => page.itemId === item.id)),
    ...pages.filter((page) => !known.has(page.itemId)),
  ];
  return { items: sortedItems, pages: sortedPages };
}

// 목차 항목. 쪽 번호는 본문 쪽(목차 제외) 기준이다.
export function buildToc(items, pages) {
  const chapters = chapterMap(items);
  const entries = [];
  for (const item of items) {
    const chapter = chapters.get(item.id);
    if (!chapter) continue;
    const first = pages.findIndex((page) => page.itemId === item.id);
    if (first < 0) continue;
    let entry = entries.find((value) => value.chapter === chapter);
    if (!entry) {
      entry = { chapter, page: first + 1, titles: [], photoCount: 0 };
      entries.push(entry);
    }
    if (item.type === 'photo') entry.photoCount += 1;
    else if (CHAPTER_LABEL[item.type]) entry.titles.push(item.title || CHAPTER_LABEL[item.type]);
  }
  return entries.map((entry) => ({
    chapter: entry.chapter,
    page: entry.page,
    titles: entry.titles.slice(0, TOC_TITLE_LIMIT),
    moreCount: Math.max(0, entry.titles.length - TOC_TITLE_LIMIT),
    photoCount: entry.photoCount,
  }));
}

// 미리보기 맨 앞에 붙이는 목차 쪽. 책 쪽 수 · 가격 · 주문 검증에는 들어가지 않는다.
// 「3-5, 8」 같은 입력을 쪽 번호 목록으로 바꾼다. 책 쪽 수 밖의 번호는 버린다.
export function parsePageSpec(text, total) {
  const found = new Set();
  for (const part of String(text || '').split(/[,\s]+/).filter(Boolean)) {
    const [from, to = from] = part.split(/[-~–]/).map((value) => parseInt(value, 10));
    if (!Number.isFinite(from) || !Number.isFinite(to)) continue;
    for (let n = Math.min(from, to); n <= Math.max(from, to) && n <= total; n += 1) if (n >= 1) found.add(n);
  }
  return [...found].sort((x, y) => x - y);
}

// [3,4,5,8] → '3–5, 8'
export function formatPageSpec(numbers) {
  const runs = [];
  for (const n of numbers) {
    const last = runs.at(-1);
    if (last && n === last[1] + 1) last[1] = n; else runs.push([n, n]);
  }
  return runs.map(([from, to]) => (from === to ? `${from}` : to === from + 1 ? `${from}, ${to}` : `${from}–${to}`)).join(', ');
}

export const tocPageIds = (line) => (Array.isArray(line.pageIds) ? line.pageIds : line.pageId ? [line.pageId] : []);

// 직접 정한 목차 줄은 쪽 번호를 적지 않고 가리키는 쪽들(pageIds)을 기억한다. 쪽을 옮겨도 번호가 따라간다.
export function resolveTocLines(lines, pages) {
  if (!Array.isArray(lines)) return null;
  return lines
    .map((line, order) => {
      const numbers = tocPageIds(line).map((id) => pages.findIndex((page) => page.id === id) + 1).filter((n) => n > 0).sort((x, y) => x - y);
      return { ...line, order, numbers, page: numbers[0] || 0, label: formatPageSpec(numbers) };
    })
    .filter((line) => String(line.title || '').trim() && line.numbers.length)
    .sort((x, y) => x.page - y.page || (x.level || 0) - (y.level || 0) || x.order - y.order)
    .map(({ order: _order, numbers: _numbers, ...line }) => line);
}

// 목차에 보일 줄 목록: 직접 정한 줄이 있으면 그것, 없으면 챕터마다 「챕터 줄 + 콘텐츠 이름 줄」로 자동 구성한다.
// 직접 정한 목차가 있어도, 그 뒤에 새로 담은 콘텐츠(예: 나중에 만든 서간집)는 목차에서 빠지지 않게 자동 줄을 덧붙인다.
function withNewContent(lines, entries, items, pages) {
  if (!Array.isArray(lines) || !items?.length) return lines;
  const has = (auto) => lines.some((line) => (auto.itemId && line.itemId === auto.itemId) || (auto.chapter && line.chapter === auto.chapter) || ((line.level || 0) === auto.level && line.title === auto.title));
  const missing = seedTocLines(entries, items, pages).filter((auto) => !has(auto));
  return missing.length ? [...lines, ...missing.map((line) => ({ ...line, id: `auto-${line.id}` }))] : lines;
}

export function tocRows(entries, lines = null, pages = [], items = null) {
  const resolved = resolveTocLines(withNewContent(lines, entries, items, pages), pages);
  if (resolved?.length) return resolved.map((line) => ({ kind: line.level ? 'sub' : 'chapter', title: line.title, label: line.label }));
  return entries.flatMap((entry) => [
    { kind: 'chapter', title: entry.chapter, label: `${entry.page}` },
    ...(entry.photoCount > 0 ? [{ kind: 'sub', title: `사진 ${entry.photoCount}장`, label: '' }] : []),
    ...entry.titles.map((title) => ({ kind: 'sub', title, label: '' })),
    ...(entry.moreCount > 0 ? [{ kind: 'sub', title: `외 ${entry.moreCount}건`, label: '' }] : []),
  ]);
}

// 목차가 길면 한 쪽에 몰아 넣지 않고 여러 쪽으로 나눈다. 한 쪽에 들어가는 양은 화면에서 잰 값 기준이다.
export const TOC_PAGE_UNITS = 8.6;
const TOC_CHAPTER_UNITS = 1.2;
export function buildTocPages(entries, lines = null, pages = [], items = null) {
  if (!entries.length) return [];
  const chunks = [];
  let current = [];
  let used = 0;
  for (const row of tocRows(entries, lines, pages, items)) {
    const cost = row.kind === 'chapter' ? TOC_CHAPTER_UNITS : 1;
    // 챕터 줄만 쪽 맨 아래에 홀로 남지 않게, 다음 줄이 들어갈 자리까지 본다
    const need = row.kind === 'chapter' ? cost + 1 : cost;
    if (current.length && used + need > TOC_PAGE_UNITS) { chunks.push(current); current = []; used = 0; }
    current.push(row);
    used += cost;
  }
  chunks.push(current);
  return chunks.map((rows, index) => ({
    id: index ? `${TOC_ITEM_ID}-${index + 1}` : TOC_ITEM_ID, itemId: TOC_ITEM_ID, type: 'toc', title: '목차', body: '', image: '', elements: [],
    content: { entries, rows, part: index + 1, parts: chunks.length },
  }));
}

// 목차를 직접 정할 때의 시작값: 챕터 줄 + 그 챕터의 콘텐츠 줄(사진첩은 사진 장수 대신 사진첩 이름). 줄마다 그 콘텐츠의 모든 쪽을 가리킨다.
export function seedTocLines(entries, items, pages) {
  const chapters = chapterMap(items);
  let n = 0;
  return entries.flatMap((entry) => {
    const own = items.filter((item) => chapters.get(item.id) === entry.chapter && CHAPTER_LABEL[item.type]);
    const idsOf = (list) => pages.filter((page) => list.some((item) => item.id === page.itemId)).map((page) => page.id);
    return [
      { id: `seed-${n += 1}`, level: 0, title: entry.chapter, chapter: entry.chapter, pageIds: idsOf(own) },
      ...own.map((item) => ({ id: `seed-${n += 1}`, level: 1, title: item.title || entry.chapter, itemId: item.id, pageIds: idsOf([item]) })),
    ].filter((line) => line.pageIds.length);
  });
}
