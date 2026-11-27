// 테이블: photos — 업로드 원본 + 복원본 (파일은 Storage, 여기엔 경로 · 메타데이터만)
import * as db from './_mock/db.js';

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
