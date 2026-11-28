// 위: 내 기록 시안 (시연 저장소) / 아래: 홈의 「도착한 시안」 (DB)
// 테이블: proofs — 운영자가 올린 시안 (쪽 이미지 + 버전)
import { supabase } from '../lib/supabase.js';
import * as db from './_mock/db.js';
import { unwrap } from './_supabaseErrors.js';

const T = 'proofs';

// 가장 최신 버전 시안
export async function findLatestByProject(projectId) {
  const rows = db.findMany(T, (r) => r.project_id === projectId).sort((a, b) => b.version - a.version);
  return rows[0] ?? null;
}

export async function insert(row) {
  return db.insert(T, row);
}

export async function update(id, patch) {
  return db.update(T, id, patch);
}

// ── 홈 (읽기 전용, Supabase) ──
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
