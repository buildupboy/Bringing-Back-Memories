import { Router } from 'express';
// import { requireAuth } from '../middlewares/requireAuth.js';

const router = Router();

// TODO(my): 내 정보(GET /my/me), 가족 구성원 관리
//   패턴은 home.routes.js 참고:
//   routes/my.routes.js → controllers/my.controller.js
//     → services/my.service.js → repositories/<테이블>.repository.js
//   인증이 필요하면 requireAuth 를 붙이고 req.user.id 를 쓴다.

export default router;
