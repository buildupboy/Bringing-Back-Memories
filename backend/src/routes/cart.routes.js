// 장바구니 API — 전부 로그인 필요. /api/v1/cart
import { Router } from 'express';
import * as cartController from '../controllers/cart.controller.js';
import { requireAuth } from '../middlewares/requireAuth.js';

const router = Router();

router.post('/recipe-estimate', cartController.getRecipeBookEstimate);
router.use(requireAuth);

router.get('/', cartController.getCart);                // 줄 + 금액 · 합계 · 배송비 (get_cart)
router.get('/options', cartController.getOptions);      // ?productType=recipe-book — 옵션 변경 시트
router.post('/items', cartController.addItem);          // { projectId } 또는 { productType, title, deliveryType, ... } — 담기 (있으면 권수만 더함)
router.patch('/items/:itemId', cartController.updateItem); // { quantity, coverOption, addDigital, giftWrap, giftMessage, isSelected }
router.delete('/items/:itemId', cartController.removeItem);

export default router;
