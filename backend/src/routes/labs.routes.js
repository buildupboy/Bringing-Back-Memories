import { Router } from 'express';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { requireAuth } from '../middlewares/requireAuth.js';
import { rateLimit } from '../middlewares/rateLimit.js';
import { isErukuDeveloper } from './handwriting_eruku.routes.js';
import { AppError } from '../utils/AppError.js';
import { ok } from '../utils/response.js';

const router = Router();
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const python = process.env.PERSONAL_FONT_PYTHON || path.join(root, 'ai/handwriting/work/personal-font', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
const script = path.join(root, 'ai/handwriting/personal_font/build_font.py');
router.get('/access', requireAuth, (req, res) => res.json(ok({ allowed: isErukuDeveloper(req.user) })));
router.post('/font', requireAuth, rateLimit({ max: 20, windowMs: 3600000, name: '폰트 실험' }), async (req, res) => {
  if (!isErukuDeveloper(req.user)) throw new AppError(403, 'LABS_FORBIDDEN', '개발자만 이용할 수 있어요.');
  const glyphs = req.body?.glyphs;
  if (!Array.isArray(glyphs) || glyphs.length < 1 || glyphs.length > 50 || glyphs.some(g => !g || typeof g.label !== 'string' || typeof g.image !== 'string' || g.image.length > 2800000)) throw new AppError(400, 'INVALID_GLYPHS', '글자 이미지 1~50개를 확인해 주세요.');
  const result = await new Promise((resolve, reject) => {
    const child = spawn(python, [script], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
    let output = ''; let finished = false;
    const timer = setTimeout(() => { child.kill(); if (!finished) { finished = true; reject(new AppError(504, 'FONT_TIMEOUT', '폰트 제작 시간이 초과됐어요.')); } }, 60000);
    child.stdout.setEncoding('utf8'); child.stdout.on('data', chunk => { output += chunk; if (output.length > 12_000_000) child.kill(); });
    child.on('error', () => { clearTimeout(timer); if (!finished) { finished = true; reject(new AppError(503, 'FONT_ENV_UNAVAILABLE', '폰트 제작 환경을 확인해 주세요.')); } });
    child.on('close', () => { clearTimeout(timer); if (finished) return; finished = true; try { const parsed = JSON.parse(output); if (!parsed.success) return reject(new AppError(400, 'FONT_BUILD_FAILED', parsed.error || '폰트를 만들지 못했어요.')); resolve(parsed); } catch { reject(new AppError(500, 'FONT_BUILD_FAILED', '폰트를 만들지 못했어요.')); } });
    child.stdin.on('error', () => {}); child.stdin.end(JSON.stringify({ glyphs }));
  });
  res.set('Cache-Control', 'no-store'); res.json(ok(result));
});
export default router;
