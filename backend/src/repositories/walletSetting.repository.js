// 테이블: wallet_settings (사용자당 1행) — 기념일 자동 결제 켜짐 · 1회 한도, 적립금 소멸 알림
import * as db from './_mock/db.js';

const T = 'wallet_settings';

export async function findByUser(userId) {
  db.ensureSeed(userId);
  return db.findOne(T, (r) => r.user_id === userId);
}

export async function update(id, patch) {
  return db.update(T, id, patch);
}
