// /api/v1/orders — 주문 · 결제 (굿즈픽 C-01 ~ C-05 를 RE 에 맞게). 전부 로그인 필요.
//   주문서는 만들기 화면(POST /orders)이나 N-09 다시 만들기(POST /shelf/:id/reorder)가 만들고, 결제는 여기서 한다.
//   TODO(결제 파트): 주문 취소 · 환불
import { Router } from 'express';
import * as orderController from '../controllers/order.controller.js';
import { requireAuth } from '../middlewares/requireAuth.js';

const router = Router();

router.use(requireAuth);

router.get('/', orderController.listOrders); //                 Y-06 주문 내역 (결제 완료 · 취소)
router.post('/', orderController.createOrder); //               { productType, projectId?, title, deliveryType, quantity, cover?, giftWrap?, shipping? } → { orderId }
router.post('/from-cart', orderController.createCartOrder); // 장바구니에서 고른 책(시안 확정)으로 주문서 → { orderId, amount }
router.get('/:id/checkout', orderController.getCheckout); //  C-01 결제 화면 데이터 (주문 · 배송지 · 쿠폰 · 결제 수단 · 금액)
router.post('/:id/quote', orderController.quote); //           { couponId, pointsToUse } → 금액 다시 계산
router.post('/:id/pay', orderController.pay); //               { couponId, pointsToUse, paymentMethodId, shipping, agreed, expectedTotal }
router.get('/:id', orderController.getOrder); //               C-05 결제 완료 · 주문 상세

export default router;
