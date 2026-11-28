// /api/v1/projects — 내 기록 파트 (노션 4. 내 기록, My › 6. API 목록)
//   홈의 「이어서 하기」 · 「진행 중 주문 요약」도 GET /projects 를 그대로 쓴다.
// TODO(project): 제작 시작(프로젝트 생성 POST /projects)은 제작 파트가 이 파일에 추가한다.
import { Router } from 'express';
import { env } from '../config/env.js';
import * as recordController from '../controllers/record.controller.js';
import { requireAuth } from '../middlewares/requireAuth.js';

const router = Router();

router.use(requireAuth);

router.get('/', recordController.listProjects); //                     N-01 진행 중 · 책장 목록
router.get('/:projectId', recordController.getProject); //             N-02 주문 추적
router.get('/:projectId/todos', recordController.getTodos); //         지금 해야 할 일
router.get('/:projectId/intake', recordController.getIntake); //       N-05 원본 인수 확인서
router.get('/:projectId/proof', recordController.getProof); //         N-03 시안 확인
router.post('/:projectId/proof/approve', recordController.approveProof);
router.post('/:projectId/proof/cancel-approval', recordController.cancelProofApproval); // 확정 1시간 안 취소
router.post('/:projectId/proof/revisions', recordController.requestRevision); //          N-04 수정 요청
router.post('/:projectId/measure-check/complete', recordController.completeMeasureCheck); // 레시피 계량 확인 끝 → 다음 단계

// 시연 전용 — 운영자 재작업 완료를 흉내낸다. 운영에서는 등록하지 않는다.
if (!env.isProd) {
  router.post('/:projectId/proof/_demo/redeliver', recordController.demoRedeliverProof);
  router.post('/:projectId/_demo/advance', recordController.demoAdvance); // 운영자 대신 제작 단계 진행
}

export default router;
