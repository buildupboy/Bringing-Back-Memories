// 테이블: invite_links
import * as db from './_mock/db.js';

const T = 'invite_links';

export async function findByToken(token) {
  return db.findOne(T, (r) => r.token === token);
}

export async function findAllByProject(projectId) {
  return db
    .findMany(T, (r) => r.project_id === projectId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function insert(row) {
  return db.insert(T, row);
}

export async function update(id, patch) {
  return db.update(T, id, patch);
}
