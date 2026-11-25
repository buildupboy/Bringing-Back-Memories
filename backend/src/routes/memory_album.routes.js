import { Router } from 'express';
import { requireAuth } from '../middlewares/requireAuth.js';
import { list } from '../controllers/memory_album.controller.js';
const router = Router();
router.get('/', requireAuth, list);
export default router;
