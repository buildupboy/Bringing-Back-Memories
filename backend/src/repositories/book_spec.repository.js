// 테이블: book_specs (소유: 각 품목) — 장바구니는 표지·쪽수만 읽는다
import { supabase } from '../lib/supabase.js';
import { unwrap } from '../utils/db.js';

export async function findByProjects(projectIds) {
  if (!projectIds.length) return [];
  return unwrap(await supabase.from('book_specs').select('project_id, cover_type, page_count, paper, cover_options').in('project_id', projectIds));
}

// 사진첩 화면에서 정한 크기·용지·쪽수를 저장한다. (책 한 권에 한 행)
export async function upsertSpec(projectId, spec) {
  return unwrap(
    await supabase
      .from('book_specs')
      .upsert({ project_id: projectId, ...spec, updated_at: new Date().toISOString() }, { onConflict: 'project_id' })
      .select('project_id, page_count, paper')
      .single(),
  );
}

export async function insertSpec(spec) {
  unwrap(await supabase.from('book_specs').insert(spec));
}
