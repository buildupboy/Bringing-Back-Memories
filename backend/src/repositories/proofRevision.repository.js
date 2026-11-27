// 테이블: proof_revisions — 시안 수정 요청 (쪽 번호 + 요청 내용)
import * as db from './_mock/db.js';

const T = 'proof_revisions';

export async function findAllByProject(projectId) {
  return db
    .findMany(T, (r) => r.project_id === projectId)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export async function insert(row) {
  return db.insert(T, row);
}
