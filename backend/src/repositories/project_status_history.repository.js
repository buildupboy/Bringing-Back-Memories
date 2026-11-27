// 테이블: project_status_histories (소유: 내 기록) — 홈은 '고객이 답해야 하는 단계'만 읽는다
import { supabase } from '../lib/supabase.js';
import { unwrap } from '../utils/db.js';

export async function findWaitingCustomerByProjects(projectIds) {
  if (!projectIds.length) return [];
  return unwrap(
    await supabase
      .from('project_status_histories')
      .select('id, project_id, step_no, label, detail, expected_at')
      .in('project_id', projectIds)
      .eq('requires_customer', true)
      .eq('state', 'in_progress'),
  );
}
