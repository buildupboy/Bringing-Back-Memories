import { Router } from 'express';
import { requireAuth } from '../middlewares/requireAuth.js';
import { createLimiter } from '../utils/rateLimit.js';
import { AppError } from '../utils/AppError.js';
import { ok } from '../utils/response.js';
import { generateHandwritingGlyph } from '../services/handwriting_ai.service.js';

const router = Router();
const limiter = createLimiter({ windowMs: 60_000, max: 5, message: '요청이 많아요. 잠시 뒤 다시 시도해 주세요.' });
router.post('/', requireAuth, async (req, res) => {
  const { character, reference } = req.body || {};
  if (typeof character !== 'string' || !/^[가-힣]$/u.test(character.normalize('NFC'))) throw new AppError(400, 'INVALID_INPUT', '한글 음절 한 글자를 입력해 주세요.');
  if (typeof reference !== 'string' || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(reference) || reference.length > 700_000) throw new AppError(400, 'INVALID_IMAGE', '손글씨 샘플 사진을 확인해 주세요.');
  limiter.hit(req.user.id);
  res.json(ok(await generateHandwritingGlyph(character.normalize('NFC'), reference)));
});
export default router;
