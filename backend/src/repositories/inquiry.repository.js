// 테이블: inquiries — 1:1 문의 (노션 Y-07)
//   아직 DB 에 테이블이 없다 → 시연 저장소에 둔다. 설계안: supabase/drafts/my_inquiries.sql
//   TODO(DB): 팀 확인 후 테이블을 만들면 이 파일 안쪽만 Supabase 로 바꾼다 (shippingAddress.repository.js 처럼).
import * as db from './_mock/db.js';

const T = 'inquiries';

export async function findAllByUser(userId) {
  return db.findMany(T, (r) => r.user_id === userId).sort((a, b) => b.created_at.localeCompare(a.created_at));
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
