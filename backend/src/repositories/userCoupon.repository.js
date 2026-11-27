// 테이블: user_coupons — 사용자가 가진 쿠폰 (발급 · 등록 · 사용 기록)
import * as db from './_mock/db.js';

const T = 'user_coupons';

export async function findAllByUser(userId) {
  db.ensureSeed(userId);
  return db.findMany(T, (r) => r.user_id === userId);
}

export async function findByUserAndCode(userId, code) {
  return db.findOne(T, (r) => r.user_id === userId && r.code === code);
}

export async function insert(row) {
  return db.insert(T, row);
}

export async function findById(id) {
  return db.findById(T, id);
}

export async function update(id, patch) {
  return db.update(T, id, patch);
}
