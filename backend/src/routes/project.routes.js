import { Router } from 'express';
// import { requireAuth } from '../middlewares/requireAuth.js';

const router = Router();

// TODO(project): 제작 프로젝트 생성·조회·수정 (/projects, /projects/:projectId)
//   패턴은 home.routes.js 참고:
//   routes/project.routes.js → controllers/project.controller.js
//     → services/project.service.js → repositories/<테이블>.repository.js
//   인증이 필요하면 requireAuth 를 붙이고 req.user.id 를 쓴다.

export default router;
