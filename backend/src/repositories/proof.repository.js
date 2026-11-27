// 테이블: proofs — 운영자가 올린 시안 (쪽 이미지 + 버전)
import * as db from './_mock/db.js';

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
