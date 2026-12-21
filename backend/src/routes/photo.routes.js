import express, { Router } from 'express';
import * as photoController from '../controllers/photo.controller.js';
import { rateLimit } from '../middlewares/rateLimit.js';
import { requireAuth } from '../middlewares/requireAuth.js';

const router = Router();

// AI 호출은 비용이 들기 때문에 로그인 사용자만, 사용자당 횟수를 제한한다.
const hour = 60 * 60 * 1000;
const audioBody = express.raw({ type: ['audio/*', 'video/webm'], limit: '10mb' });

// POST /api/v1/photos/transcribe — 본문은 녹음 파일 원본(Content-Type: audio/webm 등). 응답 { text }
router.post('/transcribe', requireAuth, rateLimit({ max: 30, windowMs: hour, name: '음성 인식' }), audioBody, photoController.transcribe);

// POST /api/v1/photos/questions — { title, date, place, people } → { questions: string[] }
router.post('/questions', requireAuth, rateLimit({ max: 60, windowMs: hour, name: '질문 생성' }), photoController.createQuestions);

// ── 사진첩 저장 (모두 로그인 필요, 본인 사진첩만 접근) ─────────────────────────
const imageBody = express.raw({ type: 'image/*', limit: '20mb' });
const mediaBody = express.raw({ type: ['audio/*', 'video/*'], limit: '100mb' });
const uploadLimit = rateLimit({ max: 300, windowMs: hour, name: '파일 업로드' });

router.post('/albums', requireAuth, photoController.createAlbum);
router.post('/albums/estimate', requireAuth, photoController.estimateAlbum);
router.put('/albums/:projectId/spec', requireAuth, photoController.saveSpec);
router.get('/albums', requireAuth, photoController.listAlbums);
router.get('/albums/:projectId', requireAuth, photoController.getAlbum);
router.delete('/albums/:projectId', requireAuth, photoController.deleteAlbum);
router.post('/albums/:projectId/photos', requireAuth, uploadLimit, imageBody, photoController.uploadPhoto);
router.post('/albums/:projectId/invites', requireAuth, photoController.createInvite);
router.get('/albums/:projectId/contributors', requireAuth, photoController.getContributors);
router.post('/albums/:projectId/restore-requests', requireAuth, photoController.requestRestore);
// 실제 AI 복원 (비용 발생: 사용자당 시간당 횟수 제한 + 사진당 복원 횟수 제한)
router.post('/albums/:projectId/restore', requireAuth, rateLimit({ max: 20, windowMs: hour, name: 'AI 복원' }), photoController.startRestore);
router.get('/albums/:projectId/restore', requireAuth, photoController.getRestoreState);
router.put('/albums/:projectId/restore/expert', requireAuth, photoController.setExpertRestore);
router.delete('/media/:mediaId', requireAuth, photoController.removeMedia);
router.patch('/:photoId', requireAuth, photoController.updatePhoto);
router.delete('/:photoId', requireAuth, photoController.deletePhoto);
router.post('/:photoId/media', requireAuth, uploadLimit, mediaBody, photoController.addMedia);

// ── 가족 초대: 로그인 없이 초대 주소(토큰)만으로 접근. 주소(IP)당 요청 횟수를 제한한다. ──
router.get('/join/:token', rateLimit({ max: 120, windowMs: hour, name: '초대 확인' }), photoController.getInviteInfo);
router.post('/join/:token/photos', rateLimit({ max: 150, windowMs: hour, name: '사진 올리기' }), imageBody, photoController.guestUpload);

// ── QR 재생: 로그인 없이 미디어 id 로 접근. 주소(IP)당 요청 횟수를 제한한다. ──
router.get('/play/:mediaId', rateLimit({ max: 300, windowMs: hour, name: 'QR 재생' }), photoController.getPlayMedia);

// TODO(photo): 복원 요청 상태 조회(processing_jobs / restoration_results) — 실제 처리 결과는 운영 단계에서 갱신

export default router;
