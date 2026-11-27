// 테이블: shipping_addresses — 내 배송지 목록 (노션 DB 통합본 33, 굿즈픽 M-08 배송지 관리와 같은 역할)
//   Supabase 연결됨 → public.shipping_addresses (마이그레이션 my_shipping_addresses)
//   시연 모드       → _mock/db.js (인메모리)
//   서버는 service_role 키로 접근한다. 본인 것인지는 service 가 user_id 로 확인한다.
import { supabase } from '../lib/supabase.js';
import { unwrap } from './_supabaseErrors.js';
import * as db from './_mock/db.js';

const T = 'shipping_addresses';
const MESSAGES = {
  conflict: '기본 배송지는 하나만 둘 수 있어요. 다시 시도해 주세요.',
  invalid: '배송지 입력 값을 확인해 주세요.',
};

export async function findAllByUser(userId) {
  if (supabase) {
    return unwrap(
      await supabase
        .from(T)
        .select('*')
        .eq('user_id', userId)
        .order('is_default', { ascending: false })
        .order('created_at', { ascending: false }),
    );
  }
  db.ensureSeed(userId);
  return db
    .findMany(T, (r) => r.user_id === userId)
    .sort((a, b) => Number(b.is_default) - Number(a.is_default) || b.created_at.localeCompare(a.created_at));
}

export async function findById(id) {
  if (supabase) {
    // uuid 형식이 아니면 DB 에 묻지 않고 "없음"으로 본다
    if (!/^[0-9a-f-]{36}$/i.test(String(id))) return null;
    return unwrap(await supabase.from(T).select('*').eq('id', id).maybeSingle());
  }
  return db.findById(T, id);
}

export async function insert(row) {
  if (supabase) return unwrap(await supabase.from(T).insert(row).select().single(), MESSAGES);
  return db.insert(T, row);
}

export async function update(id, patch) {
  if (supabase) {
    return unwrap(
      await supabase
        .from(T)
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single(),
      MESSAGES,
    );
  }
  return db.update(T, id, patch);
}

export async function remove(id) {
  if (supabase) {
    unwrap(await supabase.from(T).delete().eq('id', id));
    return true;
  }
  return db.remove(T, id);
}
