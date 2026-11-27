// 테이블: projects
import * as db from './_mock/db.js';

const T = 'projects';

// statuses 를 주면 그 상태만
export async function findAllByOwner(ownerId, statuses) {
  db.ensureSeed(ownerId);
  return db.findMany(T, (r) => r.owner_id === ownerId && (!statuses || statuses.includes(r.status)));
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
