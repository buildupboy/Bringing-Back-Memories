// 테이블: anniversary_suggestions (소유: 주문·결제 + 기념일) — 홈은 '보낸 제안'이 있는지만 읽는다
import { supabase } from '../lib/supabase.js';
import { unwrap } from '../utils/db.js';

export async function findSentByUser(userId) {
  return unwrap(
    await supabase.from('anniversary_suggestions').select('id, anniversary_id, product_type').eq('user_id', userId).eq('status', 'sent'),
  );
}
