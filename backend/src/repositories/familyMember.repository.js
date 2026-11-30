// 테이블: family_members — MY › 우리 가족 (사진 정보 입력의 인물 태그 후보, 기념일 대상)
//   Supabase 가 연결돼 있으면 DB, 아니면(시연 모드) 시연 저장소. 서비스는 아래 내 기록 모양(owner_id · name)으로만 쓴다.
import { supabase } from '../lib/supabase.js';
import * as db from './_mock/db.js';
import { unwrap } from './_supabaseErrors.js';

const T = 'family_members';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// DB 행 → 내 기록 모양. DB 에 없는 표시용 색(photo_tone)은 id 로 정한다.
const toneOf = (id) => [...String(id)].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 6;
const fromDb = (r) => ({
  id: r.id,
  owner_id: r.user_id,
  name: r.display_name,
  relation: r.relation,
  photo_tone: toneOf(r.id),
  created_at: r.created_at,
});
function toDb(row) {
  const out = {};
  if ('owner_id' in row) out.user_id = row.owner_id;
  if ('name' in row) out.display_name = row.name;
  if ('relation' in row) out.relation = row.relation;
  return out;
}

export async function findAllByOwner(ownerId) {
  if (!supabase) {
    db.ensureSeed(ownerId);
    return db.findMany(T, (r) => r.owner_id === ownerId).sort((a, b) => a.created_at.localeCompare(b.created_at));
  }
  return unwrap(await supabase.from(T).select('*').eq('user_id', ownerId).order('created_at')).map(fromDb);
}

export async function findById(id) {
  if (!supabase) return db.findById(T, id);
  if (!UUID.test(String(id))) return null;
  const row = unwrap(await supabase.from(T).select('*').eq('id', id).maybeSingle());
  return row ? fromDb(row) : null;
}

export async function insert(row) {
  if (!supabase) return db.insert(T, row);
  return fromDb(unwrap(await supabase.from(T).insert(toDb(row)).select('*').single()));
}

export async function update(id, patch) {
  if (!supabase) return db.update(T, id, patch);
  const dbPatch = toDb(patch);
  if (Object.keys(dbPatch).length === 0) return findById(id);
  return fromDb(unwrap(await supabase.from(T).update(dbPatch).eq('id', id).select('*').single()));
}

export async function remove(id) {
  if (!supabase) return db.remove(T, id);
  unwrap(await supabase.from(T).delete().eq('id', id));
  return true;
}
