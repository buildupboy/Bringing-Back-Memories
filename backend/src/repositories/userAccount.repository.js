// 테이블: public.users (노션 DB 통합본 01) — auth.users 와 1:1 인 회원 행.
//   다른 테이블(shipping_addresses 등)이 users(id) 를 FK 로 가리키므로, 그 테이블에 쓰기 전에 행이 있어야 한다.
//   시연 모드(Supabase 없음)에서는 아무 것도 하지 않는다 (_mock/db.js 의 users 를 쓴다).
//   TODO(공통): 쓰기는 회원 · 인증 담당 몫이다. 공통 쪽에 auth.users → public.users 트리거가 생기면 ensureRow 는 지워도 된다.
import { supabase } from '../lib/supabase.js';
import { unwrap } from './_supabaseErrors.js';

// 없으면 만든다 (이미 있으면 건드리지 않는다)
export async function ensureRow({ id, email = null }) {
  if (!supabase) return;
  unwrap(await supabase.from('users').upsert({ id, email }, { onConflict: 'id', ignoreDuplicates: true }));
}

// 가입 · 내 정보 수정 때 이름 · 휴대폰 · 이메일을 맞춰 둔다
export async function upsertProfile({ id, email, name, phone }) {
  if (!supabase) return;
  const row = { id, updated_at: new Date().toISOString() };
  if (email !== undefined) row.email = email;
  if (name !== undefined) row.name = name;
  if (phone !== undefined) row.phone = phone;
  unwrap(await supabase.from('users').upsert(row, { onConflict: 'id' }));
}
