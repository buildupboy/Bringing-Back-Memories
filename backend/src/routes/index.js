// ★ 공용 파일 — 본인 라우터 줄만 추가하고 남의 줄은 건드리지 마라.
import { Router } from 'express';
import { ok } from '../utils/response.js';

import anniversaryRoutes from './anniversary.routes.js';
import authRoutes from './auth.routes.js';
import gatherRoutes from './gather.routes.js';
import homeRoutes from './home.routes.js';
import meRoutes from './me.routes.js';
import myRoutes from './my.routes.js';
import orderRoutes from './order.routes.js';
import photoRoutes from './photo.routes.js';
import productRoutes from './product.routes.js';
import projectRoutes from './project.routes.js';
import shelfRoutes from './shelf.routes.js';

const router = Router();

router.get('/health', (req, res) => {
  res.json(ok({ status: 'up' }));
});

router.use('/auth', authRoutes);
router.use('/home', homeRoutes);
router.use('/products', productRoutes);
router.use('/projects', projectRoutes);
router.use('/gather', gatherRoutes);
router.use('/photos', photoRoutes);
router.use('/orders', orderRoutes);
router.use('/shelf', shelfRoutes);
router.use('/anniversaries', anniversaryRoutes);
router.use('/my', myRoutes);
router.use('/me', meRoutes); // 지갑 (결제 수단 · 쿠폰 · 적립금)

export default router;
