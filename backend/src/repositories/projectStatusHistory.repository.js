// 테이블: project_status_histories
//   프로젝트의 단계 목록과 단계별 상태(done / current / pending). 화면은 이 행을 그대로 그린다.
import * as db from './_mock/db.js';

const T = 'project_status_histories';

export async function findAllByProject(projectId) {
  return db.findMany(T, (r) => r.project_id === projectId).sort((a, b) => a.seq - b.seq);
}

export async function findAllByProjects(projectIds) {
  const ids = new Set(projectIds);
  return db.findMany(T, (r) => ids.has(r.project_id)).sort((a, b) => a.seq - b.seq);
}

export async function insert(row) {
  return db.insert(T, row);
}

export async function update(id, patch) {
  return db.update(T, id, patch);
}
