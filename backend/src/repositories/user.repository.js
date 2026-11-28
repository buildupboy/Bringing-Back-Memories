// 테이블: users
//   내 기록 · 결제는 시연 저장소의 값(지난 배송지 last_shipping 등)을, 홈은 DB 의 이름 · 이메일을 쓴다.
//   findById 는 둘을 합쳐 돌려준다 (DB 값이 우선). Supabase 가 없으면 시연 저장소만.
import { supabase } from '../lib/supabase.js';
import * as db from './_mock/db.js';
import { unwrap } from './_supabaseErrors.js';

export async function findById(userId) {
  db.ensureSeed(userId);
  const mock = db.findById('users', userId);
  if (!supabase) return mock;
  const row = unwrap(await supabase.from('users').select('id, name, email').eq('id', userId).maybeSingle());
  if (!row && !mock) return null;
  return { ...(mock ?? {}), ...(row ?? {}) };
}

// 시연 저장소 쪽 값(last_shipping · 프로필 표시용)만 바꾼다. DB users 는 userAccount.repository 가 맡는다.
export async function update(userId, patch) {
  return db.update('users', userId, patch);
}
