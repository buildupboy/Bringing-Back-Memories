// 통합 책의 레시피 챕터를 레시피북 편집기로 고칠 때 쓰는 값들.
// 레시피북 편집기는 /recipe/book/* 화면과 RecipeProvider 상태를 그대로 쓰되, 내 레시피북 초안과 섞이지 않게 별도 저장(scope)에 둔다.
export const LETTER_MODE_KEY = 're-integrated-book-letter-mode'; // sessionStorage: 통합 책에서 서간집을 만들러 나간 동안
export const LETTER_BOOK_DRAFT_KEY = 're-letter-book-draft-integrated'; // 통합 책에서 「서간집 만들기」로 새로 쓰는 편지 초안(내 서간집 초안과 섞이지 않는다)
export const LETTER_EDIT_KEY = 're-integrated-book-letter-edit'; // sessionStorage: 책에 담긴 편지를 서간집 편집기로 고치러 나간 동안(돌아오면 편지를 바꿔 담는다)
export const LETTER_HANDOFF_KEY = 're-integrated-book-letter-handoff'; // sessionStorage: 서간집을 다 만들고 책에 이어 담을 때
export const NEW_RECIPE_SCOPE = 'integrated-new'; // 책에서 「새로 제작」한 레시피를 담는 책 전용 초안(내 레시피북의 작성 중 레시피와 섞이지 않는다)
export const RECIPE_EDIT_SCOPE = 'integrated-book';
export const RECIPE_EDIT_KEY = 're-integrated-book-recipe-edit'; // sessionStorage: { initial } — 이 값이 있는 동안 /recipe 화면이 통합 책 모드로 열린다
export const RECIPE_EDIT_PATHS = ['/recipe/book/preview', '/recipe/book/pages', '/recipe/book/edit'];

const SIZE = { square_210: '정사각형', a5: 'A5', b5: 'B5' };
const COVER = { hard: '하드커버', soft: '소프트커버', cloth: '천 표지' };

// 책에 담긴 레시피 항목 → 레시피북의 레시피 key ('cur' | 'm12')
export function recipeKeysOf(items) {
  const keys = [];
  for (const item of items) {
    if (item.type !== 'recipe') continue;
    const key = item.sourceId === 'cur' ? 'cur' : /^m\d+$/.test(item.sourceId || '') ? item.sourceId : null;
    if (key && !keys.includes(key)) keys.push(key);
  }
  return keys;
}

// 편집기에 처음 채울 초안(persist.js 의 저장 형식). 이미 저장된 초안이 있으면 쓰이지 않는다.
export function buildRecipeSeed(items, draft = {}) {
  const keys = recipeKeysOf(items);
  const cur = [...items].reverse().find((item) => item.type === 'recipe' && item.sourceId === 'cur');
  const content = cur?.content || {};
  return {
    version: 1,
    activeBookId: 'integrated-book',
    book: { title: '', size: SIZE[draft.size] || '정사각형', cover: COVER[draft.cover] || '하드커버', design: '사진 크게', paper: '무광', spreads: null, opts: { stories: true, memo: true } },
    bookPick: keys,
    qrPlaces: {}, paid: false,
    ...(keys.includes('cur') ? { recipeName: cur?.title || '', ingredients: content.ingredients || [], steps: content.steps || [], servings: content.servings || '' } : {}),
  };
}

// ── 편집 결과 가져오기 ───────────────────────────────────────────────
// 편집기에서 「이 챕터 편집 완료」를 누르면 쪽 구성을 이 키의 IndexedDB 기록으로 넘기고, 책 화면이 열릴 때 한 번 가져온다.
export const RECIPE_SNAPSHOT_KEY = 're-integrated-book-recipe-snapshot-v1';
export const BOOK_STEP_KEY = 're-integrated-book-step'; // sessionStorage: 책 화면으로 돌아올 때 열 단계

const itemKey = (item) => (item.type === 'recipe' ? (item.sourceId === 'cur' ? 'cur' : /^m\d+$/.test(item.sourceId || '') ? item.sourceId : null) : null);

// snapshot: { book, recipes: { [key]: 레시피 데이터 }, pages: [{ key, spread, side }] }
// 레시피 항목의 쪽을 편집기에서 만든 쪽(펼침면의 왼쪽·오른쪽)으로 바꾼다. 편집기에 없던 레시피는 그대로 둔다.
export function applyRecipeSnapshot(draft, snapshot, makeId) {
  if (!snapshot?.pages?.length) return draft;
  const byKey = new Map();
  for (const page of snapshot.pages) byKey.set(page.key, [...(byKey.get(page.key) || []), page]);
  let pages = draft.pages;
  for (const item of draft.items) {
    const key = itemKey(item);
    const made = key && byKey.get(key);
    if (!made) continue;
    // 이미 있던 쪽은 같은 id 와 그 쪽에 넣은 QR 같은 요소를 그대로 이어받는다 (편집할 때마다 쪽이 새로 만들어지지 않게)
    const before = new Map(pages.filter((page) => page.itemId === item.id && page.type === 'recipespread').map((page) => [`${page.content?.spread?.id}|${page.content?.side}`, page]));
    const mine = made.map((page) => ({
      id: before.get(`${page.spread?.id}|${page.side}`)?.id || makeId(), itemId: item.id, type: 'recipespread', title: item.title || '', body: '', image: '', elements: before.get(`${page.spread?.id}|${page.side}`)?.elements || [],
      sourceId: item.sourceId || null, content: { key, spread: page.spread, side: page.side },
    }));
    const first = pages.findIndex((page) => page.itemId === item.id);
    const rest = pages.filter((page) => page.itemId !== item.id);
    const at = first < 0 ? rest.length : pages.slice(0, first).filter((page) => page.itemId !== item.id).length;
    pages = [...rest.slice(0, at), ...mine, ...rest.slice(at)];
  }
  return { ...draft, pages, recipeSnapshot: { book: snapshot.book, recipes: { ...(draft.recipeSnapshot?.recipes || {}), ...snapshot.recipes } } };
}

// blob: 주소(이 탭에서만 열리는 사진)는 데이터 주소로 바꿔서 새로고침해도 남게 한다.
export async function inlineBlobUrls(value) {
  if (typeof value === 'string') {
    if (!value.startsWith('blob:')) return value;
    try {
      const blob = await (await fetch(value)).blob();
      return await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(blob); });
    } catch { return ''; }
  }
  if (Array.isArray(value)) return Promise.all(value.map(inlineBlobUrls));
  if (value && typeof value === 'object') {
    const entries = await Promise.all(Object.entries(value).map(async ([k, v]) => [k, await inlineBlobUrls(v)]));
    return Object.fromEntries(entries);
  }
  return value;
}
