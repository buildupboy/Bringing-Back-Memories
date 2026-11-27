// /api/v1/gather — 가족 공동 수집 (노션 G-01 ~ G-04)
//   비로그인 허용은 초대 토큰으로 들어오는 가족 업로드 3개뿐이다. 토큰이 가리키는 프로젝트로만 접근한다.
import { Router } from 'express';
import * as gatherController from '../controllers/gather.controller.js';
import { requireAuth } from '../middlewares/requireAuth.js';

const router = Router();

// ── 가족용 (비로그인, 토큰 인증) — 아래 :projectId 라우트보다 먼저 둔다 ──
router.get('/join/:token', gatherController.getJoinInfo); //                  G-03 업로드 화면 정보
router.post('/:token/photos', gatherController.uploadPhoto); //               G-03 가족 업로드
router.delete('/:token/photos/:photoId', gatherController.deleteMyPhoto); //   내가 올린 사진 지우기

// ── 주문자용 ──
router.get('/:projectId', requireAuth, gatherController.getSummary); //                      G-01 수집 현황
router.post('/:projectId/invite', requireAuth, gatherController.createInvite); //            G-02 초대 링크 생성
router.delete('/:projectId/invite/:token', requireAuth, gatherController.revokeInvite); //   링크 회수
router.get('/:projectId/duplicates', requireAuth, gatherController.getDuplicates); //        G-04 중복 합침 결과
router.post('/:projectId/duplicates/:groupId/split', requireAuth, gatherController.splitDuplicate); // 따로 두기

export default router;
