// 테이블: payment_methods — PG 빌링키 + 표시용 정보(카드사 · 끝 4자리)만. 카드 번호 · CVC 컬럼은 없다.
import * as db from './_mock/db.js';

const T = 'payment_methods';

export async function findAllByUser(userId) {
  db.ensureSeed(userId);
  return db
    .findMany(T, (r) => r.user_id === userId)
    .sort((a, b) => Number(b.is_default) - Number(a.is_default) || a.created_at.localeCompare(b.created_at));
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
