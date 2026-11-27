// 테이블: photos (소유: 사진첩 · 내 기록) — 홈은 읽기만 한다
import { supabase } from '../lib/supabase.js';
import { unwrap, unwrapCount } from '../utils/db.js';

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
