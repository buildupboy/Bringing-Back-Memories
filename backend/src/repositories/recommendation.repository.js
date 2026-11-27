// 테이블: recommendations — 보관함 기반 추천 (만드는 배치는 따로, 홈은 읽기와 '관심 없음'만)
import { supabase } from '../lib/supabase.js';
import { unwrap } from '../utils/db.js';

const COLUMNS = 'id, type, title, reason, product_type, item_count, restore_count, anniversary_id, score';

// 숨김 기간(hidden_until)이 끝난 active 추천, 점수 높은 순
export async function findVisibleByUser(userId, ymd, limit) {
  return unwrap(
    await supabase
      .from('recommendations')
      .select(COLUMNS)
      .eq('user_id', userId)
      .eq('status', 'active')
      .or(`hidden_until.is.null,hidden_until.lt.${ymd}`)
      .order('score', { ascending: false })
      .limit(limit),
  );
}

export async function findByIdForUser(userId, id) {
  return unwrap(await supabase.from('recommendations').select(COLUMNS).eq('user_id', userId).eq('id', id).maybeSingle());
}

export async function dismiss(userId, id, hiddenUntil) {
  return unwrap(
    await supabase
      .from('recommendations')
      .update({ status: 'dismissed', hidden_until: hiddenUntil })
      .eq('user_id', userId)
      .eq('id', id)
      .select('id'),
  );
}
