// 테이블: project_media — 목소리 · 영상 (QR 콘텐츠). 등록은 제작 파트, 내 기록은 조회만 한다.
import * as db from './_mock/db.js';

export async function findAllByProjects(projectIds) {
  const ids = new Set(projectIds);
  return db.findMany('project_media', (r) => ids.has(r.project_id));
}
