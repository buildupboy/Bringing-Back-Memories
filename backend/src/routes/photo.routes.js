import { Router } from 'express';
// import { requireAuth } from '../middlewares/requireAuth.js';

const router = Router();

// TODO(photo): 사진 업로드(Storage) 및 복원 요청/상태 조회
//   패턴은 home.routes.js 참고:
//   routes/photo.routes.js → controllers/photo.controller.js
//     → services/photo.service.js → repositories/<테이블>.repository.js
//   인증이 필요하면 requireAuth 를 붙이고 req.user.id 를 쓴다.

export default router;
