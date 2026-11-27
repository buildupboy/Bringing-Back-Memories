// 테이블: family_members
import * as db from './_mock/db.js';

const T = 'family_members';

export async function findAllByOwner(ownerId) {
  db.ensureSeed(ownerId);
  return db
    .findMany(T, (r) => r.owner_id === ownerId)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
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
