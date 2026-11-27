// /api/v1/me — 지갑 (결제 수단 · 쿠폰 · 적립금, 시안 Y-09 ~ Y-11). 전부 로그인 필요.
import { Router } from 'express';
import * as walletController from '../controllers/wallet.controller.js';
import { requireAuth } from '../middlewares/requireAuth.js';

const router = Router();

router.use(requireAuth);

// Y-09 결제 수단 — PG 빌링키만 받는다 (카드 번호 · CVC 는 받지 않는다)
router.get('/payment-methods', walletController.listPaymentMethods);
router.post('/payment-methods', walletController.addPaymentMethod); //                { provider, billingKey }
router.patch('/payment-methods/:id/default', walletController.setDefaultPaymentMethod);
router.delete('/payment-methods/:id', walletController.removePaymentMethod);

// 기념일 자동 결제
router.get('/auto-pay', walletController.getAutoPay);
router.patch('/auto-pay', walletController.updateAutoPay); //                          { enabled, limitAmount }

// Y-10 쿠폰
router.get('/coupons', walletController.listCoupons); //                               ?status=available|used
router.post('/coupons', walletController.registerCoupon); //                           { code }

// Y-11 적립금
router.get('/points', walletController.getPoints);
router.patch('/points', walletController.updatePointSettings); //                      { notifyBeforeExpiry }
router.get('/points/history', walletController.getPointHistory); //                    ?cursor=

export default router;
