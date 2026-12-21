// ★ 공용 파일 — 본인 라우터 줄만 추가하고 남의 줄은 건드리지 마라.
import { Router } from 'express';
import { ok } from '../utils/response.js';

import anniversaryRoutes from './anniversary.routes.js';
import authRoutes from './auth.routes.js';
import cartRoutes from './cart.routes.js';
import gatherRoutes from './gather.routes.js';
import homeRoutes from './home.routes.js';
import letterOcrRoutes from './letter_ocr.routes.js';
import handwritingAiRoutes from './handwriting_ai.routes.js';
import handwritingErukuRoutes from './handwriting_eruku.routes.js';
import labsRoutes from './labs.routes.js';
import memoryBackupRoutes from './memory_backup.routes.js';
import memoryPublicationRoutes from './memory_publication.routes.js';
import integratedBookRoutes from './integrated_book.routes.js';
import memoryFileRoutes from './memory_file.routes.js';
import { letterGatherOwnerRoutes, letterInviteRoutes } from './letter_gather.routes.js';
import memoryAlbumRoutes from './memory_album.routes.js';
import meRoutes from './me.routes.js';
import myRoutes from './my.routes.js';
import orderRoutes from './order.routes.js';
import photoRoutes from './photo.routes.js';
import productRoutes from './product.routes.js';
import projectRoutes from './project.routes.js';
import recipeCollectRoutes from './recipeCollect.routes.js';
import recipeRoutes from './recipe.routes.js';
import shelfRoutes from './shelf.routes.js';

const router = Router();

router.get('/health', (req, res) => {
  res.json(ok({ status: 'up' }));
});

router.use('/auth', authRoutes);
router.use('/home', homeRoutes);
router.use('/letter-ocr', letterOcrRoutes);
router.use('/handwriting-ai', handwritingAiRoutes);
router.use('/handwriting-eruku', handwritingErukuRoutes);
router.use('/labs', labsRoutes);
router.use('/memory-backups', memoryBackupRoutes);
router.use('/memory-publications', memoryPublicationRoutes);
router.use('/integrated-books', integratedBookRoutes);
router.use('/memory-files', memoryFileRoutes);
router.use('/letter-gather', letterGatherOwnerRoutes);
router.use('/letter-invites', letterInviteRoutes);
router.use('/memory-albums', memoryAlbumRoutes);
router.use('/products', productRoutes);
router.use('/projects', projectRoutes);
router.use('/recipes', recipeRoutes);
router.use('/recipe-collect', recipeCollectRoutes); // 레시피 함께 모으기 (가족 링크 업로드)
router.use('/gather', gatherRoutes);
router.use('/photos', photoRoutes);
router.use('/orders', orderRoutes);
router.use('/shelf', shelfRoutes);
router.use('/anniversaries', anniversaryRoutes);
router.use('/my', myRoutes);
router.use('/cart', cartRoutes);
router.use('/me', meRoutes); // 지갑 (결제 수단 · 쿠폰 · 적립금)

export default router;
