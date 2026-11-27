// 테이블: proofs (소유: 내 기록) — 홈은 '도착한 시안'만 읽는다
import { supabase } from '../lib/supabase.js';
import { unwrap } from '../utils/db.js';

export async function findSentByProjects(projectIds) {
  if (!projectIds.length) return [];
  return unwrap(
    await supabase
      .from('proofs')
      .select('id, project_id, version, respond_due_at, free_revisions_left, sent_at')
      .in('project_id', projectIds)
      .eq('status', 'sent')
      .order('respond_due_at', { ascending: true }),
  );
}
