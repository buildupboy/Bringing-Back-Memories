import { Router } from 'express';
// import { requireAuth } from '../middlewares/requireAuth.js';

const router = Router();

// TODO(product): 상품 상세 GET /products/:type
//   패턴은 home.routes.js 참고:
//   routes/product.routes.js → controllers/product.controller.js
//     → services/product.service.js → repositories/<테이블>.repository.js
//   인증이 필요하면 requireAuth 를 붙이고 req.user.id 를 쓴다.

export default router;
