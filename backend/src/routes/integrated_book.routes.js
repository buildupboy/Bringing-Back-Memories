import { Router } from 'express';
import { requireAuth } from '../middlewares/requireAuth.js';
import * as controller from '../controllers/integrated_book.controller.js';

const router = Router();
router.get('/:projectId', requireAuth, controller.get);
export default router;
