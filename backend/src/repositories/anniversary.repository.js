// 위: MY › 기념일 (시연 저장소) / 아래: 홈이 읽는 기념일 (DB)
// 테이블: anniversaries
import { supabase } from '../lib/supabase.js';
import * as db from './_mock/db.js';
import { unwrap } from './_supabaseErrors.js';

const T = 'anniversaries';

export async function findAllByOwner(ownerId) {
  db.ensureSeed(ownerId);
  return db.findMany(T, (r) => r.owner_id === ownerId);
}

export async function findById(id) {
  return db.findById(T, id);
}

export async function insert(row) {
  return db.insert(T, row);
}

export async function update(id, patch) {
  return db.update(T, id, patch);
}

export async function remove(id) {
  return db.remove(T, id);
}

// 인물이 지워지면 기념일의 대상 인물 연결만 끊는다 (기념일 자체는 남긴다)
export async function clearFamilyMember(ownerId, familyMemberId) {
  const rows = db.findMany(T, (r) => r.owner_id === ownerId && r.family_member_id === familyMemberId);
  for (const row of rows) db.update(T, row.id, { family_member_id: null });
}

// ── 홈 (읽기 전용, Supabase) ──
export async function findAllByUser(userId) {
  return unwrap(await supabase.from('anniversaries').select('id, name, date, repeat_yearly').eq('user_id', userId));
}

export async function findByIdForUser(userId, id) {
  return unwrap(
    await supabase.from('anniversaries').select('id, name, date, repeat_yearly').eq('user_id', userId).eq('id', id).maybeSingle(),
  );
}
