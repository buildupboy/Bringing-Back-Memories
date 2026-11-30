// 테이블: anniversaries (소유: 내 기록) — MY › 기념일에서 쓰고, 홈은 읽기만 한다
//   Supabase 가 연결돼 있으면 DB, 아니면(시연 모드) 시연 저장소.
//   위: MY (내 기록 모양: owner_id · month · day · year · family_member_id) / 아래: 홈 (읽기 전용, DB 모양 그대로)
//
//   DB 는 date 한 칸이다. 매년 반복하는 기념일은 연도가 없으므로 2000년(윤년 — 2월 29일도 담긴다)으로 저장하고,
//   읽을 때 repeat_yearly 면 연도를 버린다. (홈은 date 의 월 · 일만 쓴다)
import { supabase } from '../lib/supabase.js';
import * as db from './_mock/db.js';
import { unwrap } from './_supabaseErrors.js';

const T = 'anniversaries';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REPEAT_YEAR = 2000;
const pad = (n) => String(n).padStart(2, '0');

function fromDb(r) {
  const [y, m, d] = String(r.date).split('-').map(Number);
  return {
    id: r.id,
    owner_id: r.user_id,
    name: r.name,
    month: m,
    day: d,
    year: r.repeat_yearly ? null : y,
    repeat_yearly: r.repeat_yearly,
    family_member_id: r.target_family_member_id,
    notify_days_before: Array.isArray(r.notify_days_before) ? r.notify_days_before : [],
    created_at: r.created_at,
  };
}

// 내 기록 모양(일부만 와도 된다) → DB 컬럼. 날짜는 합쳐서 써야 하므로 current(바뀌기 전 행)를 같이 받는다.
function toDb(patch, current = {}) {
  const out = {};
  if ('owner_id' in patch) out.user_id = patch.owner_id;
  if ('name' in patch) out.name = patch.name;
  if ('repeat_yearly' in patch) out.repeat_yearly = patch.repeat_yearly;
  if ('family_member_id' in patch) out.target_family_member_id = patch.family_member_id;
  if ('notify_days_before' in patch) out.notify_days_before = patch.notify_days_before;
  if (['month', 'day', 'year', 'repeat_yearly'].some((k) => k in patch)) {
    const merged = { ...current, ...patch };
    const year = merged.repeat_yearly ? REPEAT_YEAR : merged.year;
    out.date = `${year}-${pad(merged.month)}-${pad(merged.day)}`;
  }
  return out;
}

export async function findAllByOwner(ownerId) {
  if (!supabase) {
    db.ensureSeed(ownerId);
    return db.findMany(T, (r) => r.owner_id === ownerId);
  }
  return unwrap(await supabase.from(T).select('*').eq('user_id', ownerId)).map(fromDb);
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
  const current = await findById(id);
  const dbPatch = toDb(patch, current ?? {});
  if (Object.keys(dbPatch).length === 0) return current;
  return fromDb(unwrap(await supabase.from(T).update(dbPatch).eq('id', id).select('*').single()));
}

export async function remove(id) {
  if (!supabase) return db.remove(T, id);
  unwrap(await supabase.from(T).delete().eq('id', id));
  return true;
}

// 인물이 지워지면 기념일의 대상 인물 연결만 끊는다 (기념일 자체는 남긴다)
export async function clearFamilyMember(ownerId, familyMemberId) {
  if (!supabase) {
    const rows = db.findMany(T, (r) => r.owner_id === ownerId && r.family_member_id === familyMemberId);
    for (const row of rows) db.update(T, row.id, { family_member_id: null });
    return;
  }
  unwrap(
    await supabase
      .from(T)
      .update({ target_family_member_id: null })
      .eq('user_id', ownerId)
      .eq('target_family_member_id', familyMemberId),
  );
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
