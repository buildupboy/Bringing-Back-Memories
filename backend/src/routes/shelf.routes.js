// /api/v1/shelf — 내 기록 · 책장 (노션 N-06 ~ N-09)
import { Router } from 'express';
import * as shelfController from '../controllers/shelf.controller.js';
import { requireAuth } from '../middlewares/requireAuth.js';

const router = Router();

router.use(requireAuth);

router.get('/', shelfController.getShelf); //                           N-06 책장
router.get('/voices', shelfController.listVoices); //                    N-06 목소리 모음 (모든 책 · 사진첩 목소리 QR)
router.get('/vault', shelfController.getVault); //                       N-06 가족 공동 보관함 (함께 보는 가족 · 책 · 새로 쌓인 사진 · 제안)
router.post('/vault/invite', shelfController.createVaultInvite); //      { projectId, expireDays } 사진 추가 받기 링크
router.get('/photos', shelfController.getRestoredPhotos); //            N-08 복원 사진 모음
router.get('/:projectId/viewer', shelfController.getViewer); //         N-07 디지털 앨범
router.get('/:projectId/reorder', shelfController.getReorderOptions); // N-09 다시 만들기 선택지
router.post('/:projectId/reorder', shelfController.reorder); //         추가 1권 / 실물 전환 / 개정판

export default router;
