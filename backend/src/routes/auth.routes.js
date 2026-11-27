import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';

const router = Router();

// 로그인 · 세션 발급은 프론트에서 Supabase Auth 로 직접 한다.
// 서버는 "확인 메일 없이 바로 쓸 수 있는 계정"을 만드는 가입만 맡는다. (비로그인 API)
// 가입 횟수 제한은 service 에서 한다 (검증을 통과한 시도만 센다).
router.post('/signup', authController.signup);

// TODO(auth): 그 밖의 로그인 보조 API
//   패턴: routes/auth.routes.js → controllers/auth.controller.js
//     → services/auth.service.js → repositories/<테이블>.repository.js

export default router;
