// 예시 수직 슬라이스. 새 기능은 이 파일 → home.controller → home.service → product.repository 흐름을 그대로 따라 한다.
import { Router } from 'express';
import * as homeController from '../controllers/home.controller.js';

const router = Router();

// GET /api/v1/home/summary — 로그인 없이 볼 수 있는 홈 요약
router.get('/summary', homeController.getSummary);

export default router;
