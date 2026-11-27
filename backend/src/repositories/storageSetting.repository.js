// 테이블: storage_settings (사용자당 1행)
import * as db from './_mock/db.js';

const T = 'storage_settings';

export async function findByUser(userId) {
  db.ensureSeed(userId);
  return db.findOne(T, (r) => r.user_id === userId);
}

export async function update(id, patch) {
  return db.update(T, id, patch);
}
