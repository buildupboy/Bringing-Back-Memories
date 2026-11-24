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

// TODO(photo): 사진 업로드(Storage) 및 복원 요청/상태 조회 — 팀 스키마(photos, processing_jobs 등) 기준으로 추가 예정

export default router;
