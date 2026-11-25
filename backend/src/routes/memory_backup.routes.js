import { Router, raw } from 'express';
import { requireAuth } from '../middlewares/requireAuth.js';
import * as controller from '../controllers/memory_backup.controller.js';

const router = Router();
router.get('/:type', requireAuth, controller.get);
router.put('/:type', requireAuth, raw({ type: 'application/octet-stream', limit: '50mb' }), controller.put);
export default router;
