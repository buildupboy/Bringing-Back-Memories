// 테이블: projects
//   위: 내 기록 · 모으기 (mock DB) / 아래: 사진첩 · 서간집 (Supabase)
import { supabase } from '../lib/supabase.js';
import * as db from './_mock/db.js';

const T = 'projects';

// statuses 를 주면 그 상태만
export async function findAllByOwner(ownerId, statuses) {
  db.ensureSeed(ownerId);
  return db.findMany(T, (r) => r.owner_id === ownerId && (!statuses || statuses.includes(r.status)));
}

export async function findById(id) {
  return db.findById(T, id);
}

export async function insert(row) {
  return db.insert(T, row);
}

export async function update(id, patch) {
  return db.update(T, id, patch);
}

// ── 사진첩 · 서간집 (Supabase) ──
export function listCompletedAlbums(ownerId) {
  return supabase.from('projects').select('id,title,photo_albums!inner(project_id)').eq('user_id', ownerId).eq('product_type', 'photobook').eq('status', 'completed').order('updated_at', { ascending: false });
}
export function findCompletedAlbum(ownerId, id) {
  return supabase.from('projects').select('id,title,photo_albums!inner(project_id)').eq('user_id', ownerId).eq('id', id).eq('product_type', 'photobook').eq('status', 'completed').maybeSingle();
}
