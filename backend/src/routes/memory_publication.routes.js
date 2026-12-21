import { Router, raw } from 'express';
import { requireAuth } from '../middlewares/requireAuth.js';
import * as controller from '../controllers/memory_publication.controller.js';

const router = Router();
router.get('/books', requireAuth, controller.listBooks);
router.get('/memory/:token', controller.readMemory);
router.get('/qr/:token', controller.readQr); // 책 속 QR(사진·영상) — 로그인 없이 연다
router.get('/book/:token', requireAuth, controller.readBook);
router.delete('/memory', requireAuth, controller.disableMemory);
router.delete('/memory/permanent', requireAuth, controller.deleteMemory);
router.post('/:kind', requireAuth, raw({ type: 'application/octet-stream', limit: '50mb' }), controller.publish);
export default router;
