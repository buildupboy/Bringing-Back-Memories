import { Router } from 'express';
// import { requireAuth } from '../middlewares/requireAuth.js';

const router = Router();

// TODO(gather): 가족 공동 수집 — 초대 링크 발급/수락, 수집 현황
//   패턴은 home.routes.js 참고:
//   routes/gather.routes.js → controllers/gather.controller.js
//     → services/gather.service.js → repositories/<테이블>.repository.js
//   인증이 필요하면 requireAuth 를 붙이고 req.user.id 를 쓴다.

export default router;
