// 테이블: anniversaries (소유: 내 기록) — 홈은 읽기만 한다
import { supabase } from '../lib/supabase.js';
import { unwrap } from '../utils/db.js';

export async function findAllByUser(userId) {
  return unwrap(await supabase.from('anniversaries').select('id, name, date, repeat_yearly').eq('user_id', userId));
}

export async function findByIdForUser(userId, id) {
  return unwrap(
    await supabase.from('anniversaries').select('id, name, date, repeat_yearly').eq('user_id', userId).eq('id', id).maybeSingle(),
  );
}
