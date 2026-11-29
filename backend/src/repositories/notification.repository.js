// 테이블: notifications — 알림함 (홈 소유). 쓰기는 각 파트가 이벤트마다 insert 한다
import { supabase } from '../lib/supabase.js';
import { unwrap, unwrapCount } from '../utils/db.js';

export async function findAllByUser(userId, type, limit = 50) {
  let query = supabase
    .from('notifications')
    .select('id, type, event, title, body, target_screen, target_id, read_at, created_at')
    .eq('user_id', userId);
  if (type) query = query.eq('type', type);
  return unwrap(await query.order('created_at', { ascending: false }).limit(limit));
}

export async function countUnread(userId) {
  return unwrapCount(
    await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', userId).is('read_at', null),
  );
}

export async function markRead(userId, id) {
  return unwrap(
    await supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('user_id', userId)
      .eq('id', id)
      .is('read_at', null)
      .select('id'),
  );
}

export async function markAllRead(userId) {
  unwrap(
    await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', userId).is('read_at', null),
  );
}

export async function insert(row) {
  unwrap(await supabase.from('notifications').insert(row));
}
