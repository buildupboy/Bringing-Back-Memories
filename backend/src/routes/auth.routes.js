import { Router } from 'express';
// import { requireAuth } from '../middlewares/requireAuth.js';

const router = Router();

// TODO(auth): 로그인/회원가입 보조 API (세션 발급은 프론트에서 Supabase Auth 로 직접 한다)
//   패턴은 home.routes.js 참고:
//   routes/auth.routes.js → controllers/auth.controller.js
//     → services/auth.service.js → repositories/<테이블>.repository.js
//   인증이 필요하면 requireAuth 를 붙이고 req.user.id 를 쓴다.

export default router;
