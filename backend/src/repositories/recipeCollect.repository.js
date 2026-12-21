// 레시피 함께 모으기 저장소: recipe_collections · recipe_collect_invites · recipe_contributions + 스토리지 recipe-collect
// Supabase 가 설정돼 있으면 DB·스토리지를, 아니면(시연 모드) 서버 메모리를 쓴다. 재시작하면 사라진다.
import { randomUUID } from 'node:crypto';
import { supabase } from '../lib/supabase.js';
import { AppError } from '../utils/AppError.js';

export const BUCKET = 'recipe-collect';

function check({ data, error }, code = 'DB_ERROR') {
  if (error) {
    console.error('[recipeCollect.repository]', error.code, error.message);
    throw new AppError(500, code, '데이터를 처리하지 못했어요. 잠시 후 다시 시도해 주세요.');
  }
  return data;
}

// ── 시연용 메모리 저장소 ──────────────────────────────────────────────
const mem = { collections: [], invites: [], items: [], files: new Map() };
const now = () => new Date().toISOString();

// ── 보관함 ──
// 레시피마다 보관함이 하나씩 있다. (같은 사용자의 같은 레시피 이름 = 같은 보관함)
export async function findCollection(userId, title) {
  if (!supabase) return mem.collections.find((c) => c.user_id === userId && c.title === title) ?? null;
  return check(await supabase.from('recipe_collections').select('*').eq('user_id', userId).eq('title', title).maybeSingle());
}

export async function ensureCollection(userId, email, title) {
  const found = await findCollection(userId, title);
  if (found) return found;
  if (!supabase) {
    const row = { id: randomUUID(), user_id: userId, title, created_at: now() };
    mem.collections.push(row);
    return row;
  }
  // 앱에서 새로 가입한 사용자는 public.users 행이 없을 수 있다. (사진첩과 같은 처리)
  const user = check(await supabase.from('users').select('id').eq('id', userId).maybeSingle());
  if (!user) check(await supabase.from('users').insert({ id: userId, email }), 'USER_CREATE_FAILED');
  return check(await supabase.from('recipe_collections').insert({ user_id: userId, title }).select().single(), 'COLLECTION_CREATE_FAILED');
}

// ── 초대 주소 ──
export async function revokeActiveInvites(collectionId) {
  if (!supabase) {
    mem.invites.filter((i) => i.collection_id === collectionId && !i.revoked_at).forEach((i) => { i.revoked_at = now(); });
    return;
  }
  check(await supabase.from('recipe_collect_invites').update({ revoked_at: now() }).eq('collection_id', collectionId).is('revoked_at', null));
}

export async function insertInvite(row) {
  if (!supabase) {
    const invite = { id: randomUUID(), revoked_at: null, created_at: now(), ...row };
    mem.invites.push(invite);
    return invite;
  }
  return check(await supabase.from('recipe_collect_invites').insert(row).select().single(), 'INVITE_CREATE_FAILED');
}

export async function findInviteByHash(tokenHash) {
  if (!supabase) {
    const invite = mem.invites.find((i) => i.token_hash === tokenHash);
    return invite ? { ...invite, collection: mem.collections.find((c) => c.id === invite.collection_id) } : null;
  }
  const row = check(await supabase.from('recipe_collect_invites').select('*, collection:recipe_collections(id, user_id, title)').eq('token_hash', tokenHash).maybeSingle());
  return row;
}

export async function findActiveInvite(collectionId) {
  if (!supabase) {
    return [...mem.invites].reverse().find((i) => i.collection_id === collectionId && !i.revoked_at && new Date(i.expires_at) > new Date()) ?? null;
  }
  return check(await supabase.from('recipe_collect_invites').select('*').eq('collection_id', collectionId).is('revoked_at', null)
    .gt('expires_at', now()).order('created_at', { ascending: false }).limit(1).maybeSingle());
}

// ── 올린 자료 ──
export async function insertItem(row) {
  if (!supabase) {
    const item = { id: randomUUID(), imported_at: null, created_at: now(), ...row };
    mem.items.push(item);
    return item;
  }
  return check(await supabase.from('recipe_contributions').insert(row).select().single(), 'ITEM_CREATE_FAILED');
}

export async function listItems(collectionId) {
  if (!supabase) return mem.items.filter((i) => i.collection_id === collectionId).sort((a, b) => a.created_at.localeCompare(b.created_at));
  return check(await supabase.from('recipe_contributions').select('*').eq('collection_id', collectionId).order('created_at'));
}

// 내 모든 레시피 보관함에 올라온 자료 (공동 보관함에서 모아 보여 줄 때 쓴다). 최신순.
export async function listItemsByUser(userId) {
  if (!supabase) {
    const mine = new Map(mem.collections.filter((c) => c.user_id === userId).map((c) => [c.id, c]));
    return mem.items
      .filter((i) => mine.has(i.collection_id))
      .map((i) => ({ ...i, collection: mine.get(i.collection_id) }))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  return check(await supabase.from('recipe_contributions').select('*, collection:recipe_collections!inner(user_id, title)')
    .eq('collection.user_id', userId).order('created_at', { ascending: false }));
}

export async function countGuestItems(collectionId, guestId) {
  if (!supabase) return mem.items.filter((i) => i.collection_id === collectionId && i.guest_id === guestId).length;
  const { count, error } = await supabase.from('recipe_contributions').select('id', { count: 'exact', head: true })
    .eq('collection_id', collectionId).eq('guest_id', guestId);
  check({ data: null, error });
  return count ?? 0;
}

export async function findGuestName(collectionId, guestId) {
  if (!supabase) return mem.items.find((i) => i.collection_id === collectionId && i.guest_id === guestId)?.contributor_name ?? null;
  const row = check(await supabase.from('recipe_contributions').select('contributor_name').eq('collection_id', collectionId).eq('guest_id', guestId).limit(1).maybeSingle());
  return row?.contributor_name ?? null;
}

// 내 보관함에 올라온 자료만 찾는다. (다른 사람의 자료 id 로는 찾을 수 없다)
export async function findOwnedItem(userId, itemId) {
  if (!supabase) {
    const item = mem.items.find((i) => i.id === itemId);
    return item && mem.collections.find((c) => c.id === item.collection_id)?.user_id === userId ? item : null;
  }
  return check(await supabase.from('recipe_contributions').select('*, collection:recipe_collections!inner(user_id)')
    .eq('id', itemId).eq('collection.user_id', userId).maybeSingle());
}

export async function deleteItem(itemId) {
  if (!supabase) {
    const index = mem.items.findIndex((i) => i.id === itemId);
    if (index >= 0) mem.items.splice(index, 1);
    mem.files.delete(itemId);
    return;
  }
  check(await supabase.from('recipe_contributions').delete().eq('id', itemId));
}

export async function markImported(userId, itemIds) {
  if (!supabase) {
    const mine = new Set(mem.collections.filter((c) => c.user_id === userId).map((c) => c.id));
    mem.items.filter((i) => mine.has(i.collection_id) && itemIds.includes(i.id)).forEach((i) => { i.imported_at = now(); });
    return;
  }
  const owned = check(await supabase.from('recipe_contributions').select('id, collection:recipe_collections!inner(user_id)')
    .in('id', itemIds).eq('collection.user_id', userId));
  if (owned.length) check(await supabase.from('recipe_contributions').update({ imported_at: now() }).in('id', owned.map((row) => row.id)));
}

// ── 파일 ──
// 메모리 모드에서는 올린 항목의 id 로 파일을 찾는다. (path 에 itemId 를 쓰지 않으므로 먼저 만든 id 를 넘긴다)
export async function uploadObject({ itemId, path, body, contentType }) {
  if (!supabase) {
    mem.files.set(itemId, { body, contentType });
    return;
  }
  const { error } = await supabase.storage.from(BUCKET).upload(path, body, { contentType, upsert: false });
  if (error) {
    console.error('[recipeCollect.repository] storage', error.message);
    throw new AppError(500, 'UPLOAD_FAILED', '파일을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.');
  }
}

export async function removeObject(path) {
  if (!supabase) return;
  await supabase.storage.from(BUCKET).remove([path]);
}

export async function signedUrl(item, seconds = 3600) {
  if (!supabase) return `/api/v1/recipe-collect/files/${item.id}`;
  const { data } = await supabase.storage.from(BUCKET).createSignedUrl(item.path, seconds);
  return data?.signedUrl ?? null;
}

export function readMemoryFile(itemId) {
  return mem.files.get(itemId) ?? null;
}
