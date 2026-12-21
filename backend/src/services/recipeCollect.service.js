// 레시피 함께 모으기 — 소유자는 링크를 만들고 모인 자료를 보고, 링크를 받은 가족은 로그인 없이 이름만 쓰고 자료를 올린다.
//   올릴 수 있는 자료: 영상(video) · 녹음(voice) · 손글씨 메모 사진(memo)
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import * as repo from '../repositories/recipeCollect.repository.js';
import { AppError } from '../utils/AppError.js';

const KINDS = {
  video: { label: '영상', ext: { 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/ogg': 'ogv', 'video/quicktime': 'mov' } },
  voice: { label: '녹음', ext: { 'audio/webm': 'webm', 'video/webm': 'webm', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/wav': 'wav' } },
  memo: { label: '메모 사진', ext: { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif' } },
  photo: { label: '책에 넣을 사진', ext: { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif' } },
};
const INVITE_DAYS = 7; // 초대 주소 유효 기간
const MAX_PER_PERSON = 50; // 참여자 1명당 올릴 수 있는 자료 수
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const baseMime = (mime = '') => mime.split(';')[0].trim().toLowerCase();
const text = (value, max) => String(value ?? '').trim().slice(0, max) || null;
const hashToken = (token) => createHash('sha256').update(String(token)).digest('hex');

async function toDto(item) {
  return {
    id: item.id,
    kind: item.kind,
    contributorName: item.contributor_name,
    fileName: item.file_name,
    mimeType: item.mime_type,
    size: item.file_size,
    duration: item.duration_seconds,
    imported: Boolean(item.imported_at),
    createdAt: item.created_at,
    url: await repo.signedUrl(item),
  };
}

// ── 소유자 ───────────────────────────────────────────────────────────
// 레시피 이름이 곧 보관함 이름이다. 이름이 바뀌면 다른 보관함(새 초대 주소)이 된다.
const recipeTitle = (recipe) => text(recipe, 30);

export async function getStatus(user, recipe) {
  const title = recipeTitle(recipe);
  const collection = title ? await repo.findCollection(user.id, title) : null;
  if (!collection) return { title, invite: null, contributors: [], items: [] }; // 아직 초대 주소를 만들지 않은 레시피
  const [invite, items] = await Promise.all([repo.findActiveInvite(collection.id), repo.listItems(collection.id)]);
  const byGuest = new Map();
  for (const item of items) {
    const entry = byGuest.get(item.guest_id) ?? { name: item.contributor_name, count: 0 };
    entry.count += 1;
    byGuest.set(item.guest_id, entry);
  }
  return {
    title: collection.title,
    invite: invite ? { expiresAt: invite.expires_at, maxPerPerson: MAX_PER_PERSON } : null,
    contributors: [...byGuest.entries()].map(([id, person]) => ({ id, ...person })),
    items: await Promise.all(items.map(toDto)),
  };
}

// 공동 보관함용 — 모든 레시피의 공유 링크로 받은 자료를 한 번에 돌려준다.
export async function listVaultItems(userId) {
  const items = await repo.listItemsByUser(userId);
  const dtos = await Promise.all(items.map(async (item) => ({ ...(await toDto(item)), recipeTitle: item.collection?.title ?? null })));
  const contributors = new Set(items.map((item) => item.contributor_name));
  return { total: dtos.length, contributorCount: contributors.size, items: dtos };
}

export async function createInvite(user, recipe) {
  const title = recipeTitle(recipe);
  if (!title) throw new AppError(400, 'RECIPE_NAME_REQUIRED', '레시피 이름을 먼저 적어 주세요.');
  const collection = await repo.ensureCollection(user.id, user.email, title);
  await repo.revokeActiveInvites(collection.id); // 새 주소를 만들면 이전 주소는 쓸 수 없다.
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000).toISOString();
  await repo.insertInvite({ collection_id: collection.id, token_hash: hashToken(token), expires_at: expiresAt, max_per_person: MAX_PER_PERSON });
  return { token, path: `/recipe-join/${token}`, expiresAt, maxPerPerson: MAX_PER_PERSON };
}

export async function removeItem(user, itemId) {
  const item = UUID.test(itemId) ? await repo.findOwnedItem(user.id, itemId) : null;
  if (!item) throw new AppError(404, 'ITEM_NOT_FOUND', '올라온 자료를 찾을 수 없어요.');
  await repo.deleteItem(item.id);
  await repo.removeObject(item.path);
}

export async function markImported(user, itemIds) {
  const ids = (Array.isArray(itemIds) ? itemIds : []).filter((id) => typeof id === 'string' && UUID.test(id)).slice(0, 200);
  if (ids.length) await repo.markImported(user.id, ids);
  return { updated: ids.length };
}

// 시연 모드에서만 쓰는 파일 읽기 (Supabase 에서는 임시 열람 주소를 쓴다)
export async function readDemoFile(user, itemId) {
  const item = UUID.test(itemId) ? await repo.findOwnedItem(user.id, itemId) : null;
  const file = item ? repo.readMemoryFile(item.id) : null;
  if (!file) throw new AppError(404, 'FILE_NOT_FOUND', '파일을 찾을 수 없어요.');
  return file;
}

// ── 가족 (로그인 없음) ───────────────────────────────────────────────
// 토큰으로 유효한 초대를 찾는다. 없는 주소는 404, 취소·만료된 주소는 410 으로 안내한다.
async function activeInvite(token) {
  const valid = typeof token === 'string' && token.length >= 20 && token.length <= 100;
  const invite = valid ? await repo.findInviteByHash(hashToken(token)) : null;
  if (!invite || !invite.collection) throw new AppError(404, 'INVITE_NOT_FOUND', '초대 주소를 찾을 수 없어요.');
  if (invite.revoked_at || new Date(invite.expires_at) <= new Date()) {
    throw new AppError(410, 'INVITE_EXPIRED', '초대 주소가 만료되었거나 취소되었어요. 초대한 사람에게 새 주소를 받아 주세요.');
  }
  return invite;
}

export async function getInviteInfo(token, guestId) {
  const invite = await activeInvite(token);
  const limit = MAX_PER_PERSON;
  const count = guestId && UUID.test(guestId) ? await repo.countGuestItems(invite.collection_id, guestId) : 0;
  const name = guestId && UUID.test(guestId) ? await repo.findGuestName(invite.collection_id, guestId) : null;
  return { title: invite.collection.title, expiresAt: invite.expires_at, maxPerPerson: limit, myCount: count, myName: name };
}

export async function guestUpload(token, buffer, mime, meta) {
  const invite = await activeInvite(token);
  const kind = KINDS[meta.kind] ? meta.kind : null;
  if (!kind) throw new AppError(400, 'INVALID_KIND', '올릴 자료의 종류가 올바르지 않아요.');
  const type = baseMime(mime);
  const ext = KINDS[kind].ext[type];
  if (!ext) throw new AppError(400, 'UNSUPPORTED_FILE', `지원하지 않는 ${KINDS[kind].label} 형식이에요.`);
  if (!Buffer.isBuffer(buffer) || !buffer.length) throw new AppError(400, 'EMPTY_FILE', '빈 파일은 올릴 수 없어요.');

  const collectionId = invite.collection_id;
  const guestId = meta.guestId && UUID.test(meta.guestId) ? meta.guestId : randomUUID();
  const knownName = meta.guestId ? await repo.findGuestName(collectionId, guestId) : null;
  const name = knownName || text(meta.guestName, 20);
  if (!name) throw new AppError(400, 'NAME_REQUIRED', '이름을 입력해 주세요.');

  const limit = MAX_PER_PERSON;
  if ((await repo.countGuestItems(collectionId, guestId)) >= limit) {
    throw new AppError(409, 'UPLOAD_LIMIT', `자료는 한 사람당 ${limit}개까지 올릴 수 있어요.`);
  }

  const itemId = randomUUID();
  const path = `${invite.collection.user_id}/${collectionId}/${itemId}.${ext}`;
  await repo.uploadObject({ itemId, path, body: buffer, contentType: type });
  const duration = Number(meta.duration);
  try {
    await repo.insertItem({
      id: itemId, collection_id: collectionId, invite_id: invite.id, guest_id: guestId, contributor_name: name, kind,
      bucket: repo.BUCKET, path, file_name: text(meta.fileName, 200) || `${kind}.${ext}`, mime_type: type, file_size: buffer.length,
      duration_seconds: Number.isFinite(duration) && duration >= 0 ? duration : null,
    });
  } catch (error) {
    await repo.removeObject(path); // DB 저장 실패 시 파일이 남지 않게 정리
    throw error;
  }
  const count = await repo.countGuestItems(collectionId, guestId);
  return { guestId, name, count, limit, remaining: Math.max(0, limit - count) };
}
