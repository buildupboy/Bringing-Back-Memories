// 테이블: photo_duplicates — 「같은 사진」 묶음. 합친 사진은 지우지 않고 숨긴다 (되돌리기 가능).
import * as db from './_mock/db.js';

const T = 'photo_duplicates';

export async function findAllByProject(projectId) {
  return db.findMany(T, (r) => r.project_id === projectId);
}

export async function findActiveByRepresentative(projectId, photoId) {
  return db.findOne(
    T,
    (r) => r.project_id === projectId && !r.split_at && r.representative_photo_id === photoId,
  );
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
