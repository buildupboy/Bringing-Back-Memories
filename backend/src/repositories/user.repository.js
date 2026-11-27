// 테이블: users
// TODO(DB): 지금은 _mock/db.js(인메모리)를 쓴다. Supabase 로 옮길 때 repositories/ 내부만 바꾸면 된다.
import * as db from './_mock/db.js';

export async function findById(userId) {
  db.ensureSeed(userId);
  return db.findById('users', userId);
}

export async function update(userId, patch) {
  return db.update('users', userId, patch);
}
