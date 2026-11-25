import { Router, raw } from 'express';
import { requireAuth } from '../middlewares/requireAuth.js';
import { recognize } from '../controllers/letter_ocr.controller.js';
const router = Router();
router.post('/', requireAuth, raw({ type: 'application/octet-stream', limit: '10mb' }), recognize);
export default router;
