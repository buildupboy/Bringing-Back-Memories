// 테이블: intake_records — 원본 인수 기록 (원본 수거형만). 입력은 운영자, 고객은 조회만.
import * as db from './_mock/db.js';

export async function findByProject(projectId) {
  return db.findOne('intake_records', (r) => r.project_id === projectId);
}
