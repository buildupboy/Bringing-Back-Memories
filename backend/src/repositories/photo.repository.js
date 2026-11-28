// 테이블: photos — 업로드 원본 + 복원본 (파일은 Storage, 여기엔 경로 · 메타데이터만)
//   위: 내 기록 · 모으기 (mock DB) / 아래: 사진첩 · 서간집 (Supabase)
import { supabase } from '../lib/supabase.js';
import { unwrapCount } from '../utils/db.js';
import * as db from './_mock/db.js';
import { unwrap } from './_supabaseErrors.js';

const T = 'photos';

export async function findAllByProject(projectId) {
  return db
    .findMany(T, (r) => r.project_id === projectId)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export async function findAllByProjects(projectIds) {
  const ids = new Set(projectIds);
  return db.findMany(T, (r) => ids.has(r.project_id));
}

// 이어 올리기: 같은 파일을 두 번 올리면 처음 것을 돌려준다
export async function findByClientId(projectId, clientId) {
  return db.findOne(T, (r) => r.project_id === projectId && r.client_id === clientId);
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

export async function remove(id) {
  return db.remove(T, id);
}

// ── 사진첩 · 서간집 (Supabase) ──
export function findIncludedByProject(projectId) {
  return supabase.from('photos').select('id,original_bucket,original_path,mime_type,file_size,title,description,sort_order,created_at').eq('project_id', projectId).eq('selection_status', 'included').order('sort_order', { ascending: true, nullsFirst: false }).order('created_at', { ascending: true }).limit(101);
}

export function downloadOriginal(path) {
  return supabase.storage.from('album-photos').download(path);
}

export async function countByProjects(projectIds) {
  if (!projectIds.length) return 0;
  return unwrapCount(
    await supabase.from('photos').select('id', { count: 'exact', head: true }).in('project_id', projectIds),
  );
}

export async function findByIds(ids) {
  if (!ids.length) return [];
  return unwrap(await supabase.from('photos').select('id, original_bucket, original_path').in('id', ids));
}

export async function searchByProjects(projectIds, term, limit = 10) {
  if (!projectIds.length) return [];
  return unwrap(
    await supabase
      .from('photos')
      .select('id, project_id, title, taken_on, place')
      .in('project_id', projectIds)
      .or(`title.ilike.%${term}%,description.ilike.%${term}%,place.ilike.%${term}%`)
      .limit(limit),
  );
}
