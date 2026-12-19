// /api/v1/recipe-collect — 레시피 함께 모으기. 링크를 받은 가족이 로그인 없이 영상·녹음·메모 사진을 올린다.
import express, { Router } from 'express';
import { env } from '../config/env.js';
import * as controller from '../controllers/recipeCollect.controller.js';
import { rateLimit } from '../middlewares/rateLimit.js';
import { requireAuth } from '../middlewares/requireAuth.js';

const router = Router();
const hour = 60 * 60 * 1000;
const fileBody = express.raw({ type: ['image/*', 'audio/*', 'video/*'], limit: '100mb' });

// ── 가족용 (로그인 없음) — 아래 소유자 라우트보다 먼저 둔다. 주소(IP)당 요청 횟수를 제한한다. ──
router.get('/join/:token', rateLimit({ max: 120, windowMs: hour, name: '초대 확인' }), controller.getInviteInfo);
router.post('/join/:token/items', rateLimit({ max: 100, windowMs: hour, name: '자료 올리기' }), fileBody, controller.guestUpload);

// ── 소유자용 (로그인) ──
router.get('/', requireAuth, controller.getStatus); //                    보관함 · 초대 상태 · 올라온 자료
router.post('/invite', requireAuth, controller.createInvite); //          초대 링크 만들기 (이전 링크는 취소)
router.post('/imported', requireAuth, controller.markImported); //        레시피로 가져간 자료 표시
router.delete('/items/:itemId', requireAuth, controller.removeItem);
if (!env.isProd) router.get('/files/:itemId', requireAuth, controller.getDemoFile); // Supabase 가 없는 시연 모드에서만 파일을 직접 내려준다

export default router;
