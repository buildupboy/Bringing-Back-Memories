// 테이블: project_members — 가족 공동 수집 참여자 / 가족 공동 보관함 공유 대상
//   비회원 가족(초대 링크로 들어온 사람)은 user_id 없이 display_name + guest_key 로 구분한다.
import * as db from './_mock/db.js';

const T = 'project_members';

export async function findAllByProject(projectId) {
  return db
    .findMany(T, (r) => r.project_id === projectId)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export async function findGuest(projectId, guestKey) {
  return db.findOne(T, (r) => r.project_id === projectId && Boolean(r.guest_key) && r.guest_key === guestKey);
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
