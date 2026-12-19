import { Router } from 'express';
import { requireAuth } from '../middlewares/requireAuth.js';
import { rateLimit } from '../middlewares/rateLimit.js';
import { AppError } from '../utils/AppError.js';
import { ok } from '../utils/response.js';
import { generateEruku } from '../services/handwriting_eruku.service.js';

const router = Router();
const active = new Set();
let generating = false;
export function isErukuDeveloper(user) {
  const configured = (process.env.ERUKU_DEVELOPER_USER_ID || '').trim();
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(configured)
    && !!user && !user.isDemo && user.id === configured;
}
router.get('/capabilities', requireAuth, (req, res) => {
  const publicTest = process.env.ERUKU_SPACE_ADAPTER === 'public-test';
  let configured = false;
  try {
    const url = new URL(process.env.ERUKU_SPACE_URL);
    const safe = url.protocol === 'https:' && url.hostname.endsWith('.hf.space') && !url.username && !url.password && !url.port && url.pathname === '/' && !url.search && !url.hash;
    configured = safe && (publicTest ? url.hostname === 'heriun-eruku-korean-demo.hf.space' : (process.env.ERUKU_SPACE_ADAPTER || 'private') === 'private' && url.hostname !== 'heriun-eruku-korean-demo.hf.space' && process.env.ERUKU_PRIVATE_SPACE_CONFIRMED === 'true' && !!process.env.HF_ERUKU_TOKEN && /^[a-zA-Z0-9][a-zA-Z0-9._-]*\/[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(process.env.ERUKU_SPACE_ID || ''));
  } catch { /* Missing or invalid configuration is unavailable. */ }
  res.json(ok({ publicTest, configured, authorized: !publicTest || isErukuDeveloper(req.user), ocrEnabled: process.env.ERUKU_OCR_ENABLED === 'true' }));
});
router.post('/generate', requireAuth, rateLimit({ max: 10, windowMs: 3600000, name: '손글씨 생성' }), async (req, res) => {
  const user = req.user.id;
  if (active.has(user) || generating) throw new AppError(429, 'ERUKU_BUSY', '이미 생성 중이에요. 완료 후 다시 시도해 주세요.');
  active.add(user);
  generating = true;
  try { res.json(ok(await generateEruku(req.body || {}, { developerAuthorized: isErukuDeveloper(req.user) }))); }
  finally { active.delete(user); generating = false; }
});
export default router;
