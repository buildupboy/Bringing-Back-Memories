// 테이블: cart_items — 장바구니 (소유: 장바구니). 항상 user_id 로 거른다
import { supabase } from '../lib/supabase.js';
import { unwrap } from '../utils/db.js';

const COLUMNS = 'id, project_id, quantity, cover_option, add_digital, gift_wrap, gift_message, is_selected, created_at, updated_at';

export async function findAllByUser(userId) {
  return unwrap(
    await supabase.from('cart_items').select(COLUMNS).eq('user_id', userId).order('created_at', { ascending: true }),
  );
}

export async function findByIdForUser(userId, id) {
  return unwrap(await supabase.from('cart_items').select(COLUMNS).eq('user_id', userId).eq('id', id).maybeSingle());
}

export async function findByProjectForUser(userId, projectId) {
  return unwrap(
    await supabase.from('cart_items').select(COLUMNS).eq('user_id', userId).eq('project_id', projectId).maybeSingle(),
  );
}

export async function insert(row) {
  return unwrap(await supabase.from('cart_items').insert(row).select(COLUMNS).single());
}

export async function update(userId, id, patch) {
  return unwrap(
    await supabase
      .from('cart_items')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('user_id', userId)
      .eq('id', id)
      .select(COLUMNS)
      .maybeSingle(),
  );
}

export async function removeMany(userId, ids) {
  if (!ids.length) return;
  unwrap(await supabase.from('cart_items').delete().eq('user_id', userId).in('id', ids));
}
