// 시연 리허설용 — 한 사용자의 인메모리 데이터를 시드 상태로 되돌린다.
// 운영(NODE_ENV=production)에서는 이 함수를 부르는 라우트 자체가 등록되지 않는다.
import * as db from './_mock/db.js';

export async function resetUser(userId) {
  db.resetUser(userId);
}
