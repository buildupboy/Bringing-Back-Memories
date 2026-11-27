// 테이블: projects (소유: 내 기록) — 홈·장바구니는 읽기만 한다
import { supabase } from '../lib/supabase.js';
import { unwrap } from '../utils/db.js';

const COLUMNS = 'id, title, product_type, status, current_step, total_steps, estimated_arrival_at, updated_at, created_at';

export function listCompletedAlbums(ownerId) {
  return supabase.from('projects').select('id,title,photo_albums!inner(project_id)').eq('user_id', ownerId).eq('product_type', 'photobook').eq('status', 'completed').order('updated_at', { ascending: false });
}

export function findCompletedAlbum(ownerId, id) {
  return supabase.from('projects').select('id,title,photo_albums!inner(project_id)').eq('user_id', ownerId).eq('id', id).eq('product_type', 'photobook').eq('status', 'completed').maybeSingle();
}

export async function findAllByUser(userId) {
  return unwrap(
    await supabase.from('projects').select(COLUMNS).eq('user_id', userId).order('updated_at', { ascending: false }),
  );
}

export async function findByIdsForUser(userId, ids) {
  if (!ids.length) return [];
  return unwrap(await supabase.from('projects').select(COLUMNS).eq('user_id', userId).in('id', ids));
}

export async function findByIdForUser(userId, id) {
  return unwrap(await supabase.from('projects').select(COLUMNS).eq('user_id', userId).eq('id', id).maybeSingle());
}

export async function searchByTitle(userId, term, limit = 10) {
  return unwrap(
    await supabase
      .from('projects')
      .select(COLUMNS)
      .eq('user_id', userId)
      .neq('status', 'draft')
      .ilike('title', `%${term}%`)
      .limit(limit),
  );
}
