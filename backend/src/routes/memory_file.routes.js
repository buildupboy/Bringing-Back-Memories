import { Router, raw } from 'express';
import { requireAuth } from '../middlewares/requireAuth.js';
import { upload } from '../controllers/memory_file.controller.js';
const router = Router();
router.post('/', requireAuth, raw({ type: 'application/octet-stream', limit: '50mb' }), upload);
export default router;
