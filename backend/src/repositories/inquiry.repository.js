// 테이블: inquiries — 1:1 문의 (노션 Y-07). migrations/20261128_my_inquiries.sql
//   Supabase 가 연결돼 있으면 DB, 아니면(시연 모드) 시연 저장소.
import { supabase } from '../lib/supabase.js';
import * as db from './_mock/db.js';
import { unwrap } from './_supabaseErrors.js';

const T = 'inquiries';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FK_VIOLATION = '23503';

export async function findAllByUser(userId) {
  if (!supabase) {
    return db.findMany(T, (r) => r.user_id === userId).sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  return unwrap(await supabase.from(T).select('*').eq('user_id', userId).order('created_at', { ascending: false }));
}

export async function findById(id) {
  if (!supabase) return db.findById(T, id);
  if (!UUID.test(String(id))) return null;
  return unwrap(await supabase.from(T).select('*').eq('id', id).maybeSingle());
}

export async function insert(row) {
  if (!supabase) return db.insert(T, row);
  const first = await supabase.from(T).insert(row).select('*').single();
  // 시연 데이터의 주문 · 프로젝트는 DB 에 없다 → 연결(FK)은 비우고 주문 번호 · 이름만 남긴다
  if (first.error?.code === FK_VIOLATION) {
    return unwrap(await supabase.from(T).insert({ ...row, order_id: null, project_id: null }).select('*').single());
  }
  return unwrap(first);
}

export async function update(id, patch) {
  if (!supabase) return db.update(T, id, patch);
  return unwrap(
    await supabase
      .from(T)
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select('*')
      .single(),
  );
}
