// 테이블: point_ledger — 적립금 원장. 적립(earn) 행은 remaining(남은 금액)과 expires_at 을 가진다.
//   사용(use) · 소멸(expire) 행은 기록만 남기고, 실제 차감은 earn 행의 remaining 에서 한다 (먼저 소멸되는 것부터).
import * as db from './_mock/db.js';

const T = 'point_ledger';

export async function findAllByUser(userId) {
  db.ensureSeed(userId);
  return db.findMany(T, (r) => r.user_id === userId);
}

export async function insert(row) {
  return db.insert(T, row);
}

export async function update(id, patch) {
  return db.update(T, id, patch);
}
