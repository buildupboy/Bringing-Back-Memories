import { Router } from 'express';
// import { requireAuth } from '../middlewares/requireAuth.js';

const router = Router();

// TODO(order): 주문 생성, 결제 확인, 주문 내역
//   패턴은 home.routes.js 참고:
//   routes/order.routes.js → controllers/order.controller.js
//     → services/order.service.js → repositories/<테이블>.repository.js
//   인증이 필요하면 requireAuth 를 붙이고 req.user.id 를 쓴다.

export default router;
