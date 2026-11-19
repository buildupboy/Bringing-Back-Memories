import { Router } from 'express';
// import { requireAuth } from '../middlewares/requireAuth.js';

const router = Router();

// TODO(anniversary): 기념일 등록·조회, 기념일 준비 추천
//   패턴은 home.routes.js 참고:
//   routes/anniversary.routes.js → controllers/anniversary.controller.js
//     → services/anniversary.service.js → repositories/<테이블>.repository.js
//   인증이 필요하면 requireAuth 를 붙이고 req.user.id 를 쓴다.

export default router;
