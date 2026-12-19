import { client } from './client.js';

// ── 소유자 (로그인) ───────────────────────────────────────────────────────────
// GET /api/v1/recipe-collect?recipe=레시피이름 — { title, invite: { expiresAt, maxPerPerson } | null, contributors[], items[] }
export function fetchCollection(recipe) {
  return client.get('/recipe-collect', { params: { recipe } });
}

// POST /api/v1/recipe-collect/invite — 새 초대 링크 (이전 링크는 취소) → { token, path, expiresAt, maxPerPerson }
export function createCollectInvite(recipe) {
  return client.post('/recipe-collect/invite', { recipe });
}

// POST /api/v1/recipe-collect/imported — 레시피로 가져간 자료 표시
export function markCollectImported(ids) {
  return client.post('/recipe-collect/imported', { ids });
}

// DELETE /api/v1/recipe-collect/items/:itemId
export function removeCollectItem(itemId) {
  return client.delete(`/recipe-collect/items/${itemId}`);
}

// 올라온 파일을 Blob 으로 받는다. (Supabase 에서는 임시 열람 주소, 시연 모드에서는 서버가 내려주는 주소)
export async function fetchCollectBlob(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('파일을 불러오지 못했어요.');
  return response.blob();
}

// ── 가족 (로그인 없음) ────────────────────────────────────────────────────────
const guestHeaders = (guestId) => (guestId ? { 'x-guest-id': guestId } : {});

// GET /api/v1/recipe-collect/join/:token — { title, expiresAt, maxPerPerson, myCount, myName }
export function fetchCollectInvite(token, guestId) {
  return client.get(`/recipe-collect/join/${token}`, { headers: guestHeaders(guestId) });
}

// POST /api/v1/recipe-collect/join/:token/items — 파일 원본 업로드 → { guestId, name, count, limit, remaining }
export function uploadCollectItem(token, file, { kind, guestName, guestId, duration } = {}) {
  return client.post(`/recipe-collect/join/${token}/items`, file, {
    headers: {
      'Content-Type': file.type,
      'x-kind': kind,
      'x-file-name': encodeURIComponent(file.name || kind),
      ...(guestName ? { 'x-guest-name': encodeURIComponent(guestName) } : {}),
      ...(duration ? { 'x-duration': duration } : {}),
      ...guestHeaders(guestId),
    },
    timeout: 180_000,
  });
}
