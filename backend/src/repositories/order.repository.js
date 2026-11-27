// 테이블: orders (+ 지금은 order_items · payments 를 한 행에 같이 둔다)
//   노션 DB 통합본: orders · order_items · payments 는 결제 파트 소유.
//   TODO(DB · 결제 파트): Supabase 로 옮길 때 orders / order_items / payments 로 나누고 이 파일 안쪽만 바꾼다.
import * as db from './_mock/db.js';

const T = 'orders';

export async function findById(id) {
  return db.findById(T, id);
}

export async function findAllByUser(userId) {
  db.ensureSeed(userId);
  return db.findMany(T, (r) => r.user_id === userId).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function insert(row) {
  return db.insert(T, row);
}

export async function update(id, patch) {
  return db.update(T, id, patch);
}
