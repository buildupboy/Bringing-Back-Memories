import { Router } from 'express';
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { requireAuth } from '../middlewares/requireAuth.js';
import { rateLimit } from '../middlewares/rateLimit.js';
import { AppError } from '../utils/AppError.js';
import { ok } from '../utils/response.js';
import { generateEruku } from '../services/handwriting_eruku.service.js';

const router = Router();
const active = new Set();
const kaggleJobs = new Map();
let generating = false;
const routeDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(routeDir, '../../..');
export function isErukuDeveloper(user) {
  const configured = (process.env.ERUKU_DEVELOPER_USER_ID || '').trim();
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(configured)
    && !!user && !user.isDemo && user.id === configured;
}
function kaggleDevEnabled(user) {
  return process.env.NODE_ENV === 'development'
    && process.env.ERUKU_KAGGLE_DEV_ENABLED === 'true'
    && !!user
    && /^[a-z0-9][a-z0-9_-]{2,49}$/.test(process.env.ERUKU_KAGGLE_USERNAME || '');
}
async function kaggleCredentials() {
  if (process.env.KAGGLE_USERNAME && process.env.KAGGLE_KEY) {
    return { username: process.env.KAGGLE_USERNAME, environment: { KAGGLE_USERNAME: process.env.KAGGLE_USERNAME, KAGGLE_KEY: process.env.KAGGLE_KEY } };
  }
  const directory = path.join(process.env.USERPROFILE || os.homedir(), '.kaggle');
  // New Kaggle API tokens (Settings → API → Create New Token) are a single string the CLI
  // reads from KAGGLE_API_TOKEN or ~/.kaggle/access_token. The token does not carry the
  // username, so the configured account is used; Kaggle rejects pushes to another owner.
  if (process.env.KAGGLE_API_TOKEN) return { username: process.env.ERUKU_KAGGLE_USERNAME, environment: {} };
  for (const name of ['access_token', 'access_token.txt']) {
    try {
      if ((await readFile(path.join(directory, name), 'utf8')).trim().length > 10) return { username: process.env.ERUKU_KAGGLE_USERNAME, environment: {} };
    } catch { /* Try the next supported local Kaggle credential file. */ }
  }
  for (const name of ['kaggle.json', 'credentials.json']) {
    try {
      const parsed = JSON.parse(await readFile(path.join(directory, name), 'utf8'));
      if (typeof parsed.username !== 'string') continue;
      if (typeof parsed.key === 'string' && parsed.key.length > 10) return { username: parsed.username, environment: { KAGGLE_USERNAME: parsed.username, KAGGLE_KEY: parsed.key } };
      // Current Kaggle CLI OAuth credentials use credentials.json and refresh
      // the access token themselves. Keep the tokens out of child env and logs.
      if (typeof parsed.access_token === 'string' && typeof parsed.refresh_token === 'string') return { username: parsed.username, environment: {} };
    } catch { /* Try the next supported local Kaggle credential file. */ }
  }
  throw new Error('Kaggle CLI credentials are not configured.');
}
function launchKaggleJob(job, zipBytes) {
  void (async () => {
    let workDir;
    try {
      workDir = await mkdtemp(path.join(os.tmpdir(), 're-eruku-kaggle-'));
      const zipPath = path.join(workDir, 'request.zip');
      await writeFile(zipPath, zipBytes, { flag: 'wx' });
      const taskDir = path.join(workDir, 'task');
      await mkdir(taskDir);
      const python = path.join(repoRoot, 'ai', 'handwriting', 'work', 'eruku-cpu', 'Scripts', 'python.exe');
      const runner = path.join(repoRoot, 'ai', 'handwriting', 'eruku', 'kaggle', 'run_dev_request.py');
      const username = process.env.ERUKU_KAGGLE_USERNAME;
      const credentials = await kaggleCredentials();
      if (credentials.username !== username) throw new Error('Configured Kaggle username does not match the signed-in CLI account.');
      const slug = `re-letter-dev-${job.id.slice(0, 8)}`;
      job.status = 'running';
      await new Promise((resolve, reject) => {
        const child = spawn(python, [runner, '--request-zip', zipPath, '--work-dir', taskDir, '--username', username, '--slug', slug], {
          cwd: repoRoot, windowsHide: true, stdio: 'ignore',
          env: { ...process.env, ...credentials.environment, PYTHONUTF8: '1' },
        });
        child.once('error', reject);
        child.once('close', code => code === 0 ? resolve() : reject(new Error(`Kaggle job exited (${code ?? 'unknown'}).`)));
      });
      const resultPath = path.join(taskDir, 'output', 're-eruku-result.zip');
      const result = await readFile(resultPath);
      if (!result.length || result.length > 55 * 1024 * 1024) throw new Error('Kaggle result archive size is invalid.');
      job.result = result;
      job.status = 'complete';
    } catch {
      job.status = 'error';
      job.error = 'Kaggle T4 실행에 실패했어요. Kaggle 계정 설정과 작업 상태를 확인해 주세요.';
    } finally {
      if (workDir && path.basename(workDir).startsWith('re-eruku-kaggle-')) {
        await rm(workDir, { recursive: true, force: true }).catch(() => {});
      }
    }
  })();
}
router.get('/capabilities', requireAuth, (req, res) => {
  const publicTest = process.env.ERUKU_SPACE_ADAPTER === 'public-test';
  let configured = false;
  try {
    const url = new URL(process.env.ERUKU_SPACE_URL);
    const safe = url.protocol === 'https:' && url.hostname.endsWith('.hf.space') && !url.username && !url.password && !url.port && url.pathname === '/' && !url.search && !url.hash;
    configured = safe && (publicTest ? url.hostname === 'heriun-eruku-korean-demo.hf.space' : (process.env.ERUKU_SPACE_ADAPTER || 'private') === 'private' && url.hostname !== 'heriun-eruku-korean-demo.hf.space' && process.env.ERUKU_PRIVATE_SPACE_CONFIRMED === 'true' && !!process.env.HF_ERUKU_TOKEN && /^[a-zA-Z0-9][a-zA-Z0-9._-]*\/[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(process.env.ERUKU_SPACE_ID || ''));
  } catch { /* Missing or invalid configuration is unavailable. */ }
  res.json(ok({ publicTest, configured, authorized: !publicTest || isErukuDeveloper(req.user), ocrEnabled: process.env.ERUKU_OCR_ENABLED === 'true', kaggleDevEnabled: kaggleDevEnabled(req.user) }));
});
router.post('/kaggle-jobs', requireAuth, async (req, res) => {
  if (!kaggleDevEnabled(req.user)) throw new AppError(403, 'ERUKU_KAGGLE_DEV_DISABLED', 'Kaggle T4 자동 실행은 활성화된 개발 환경에서만 사용할 수 있어요.');
  if (req.body?.consent !== true) throw new AppError(400, 'ERUKU_KAGGLE_CONSENT', '비공개 Kaggle 데이터셋 처리에 동의해 주세요.');
  const encoded = req.body?.requestZip;
  if (typeof encoded !== 'string' || encoded.length > 16 * 1024 * 1024 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw new AppError(400, 'ERUKU_INVALID_REQUEST', '요청 ZIP 형식 또는 크기를 확인해 주세요.');
  const zipBytes = Buffer.from(encoded, 'base64');
  if (!zipBytes.length || zipBytes.length > 12 * 1024 * 1024 || zipBytes.toString('base64') !== encoded) throw new AppError(400, 'ERUKU_INVALID_REQUEST', '요청 ZIP 형식 또는 크기를 확인해 주세요.');
  const userId = req.user.id;
  const job = { id: randomUUID(), userId, status: 'queued', createdAt: Date.now() };
  kaggleJobs.set(job.id, job);
  for (const [id, old] of kaggleJobs) if (Date.now() - old.createdAt > 30 * 60 * 1000) kaggleJobs.delete(id);
  launchKaggleJob(job, zipBytes);
  res.status(202).json(ok({ jobId: job.id, status: job.status }));
});
router.get('/kaggle-jobs/:jobId', requireAuth, (req, res) => {
  if (!kaggleDevEnabled(req.user)) throw new AppError(403, 'ERUKU_KAGGLE_DEV_DISABLED', 'Kaggle T4 자동 실행은 활성화된 개발 환경에서만 사용할 수 있어요.');
  const job = kaggleJobs.get(req.params.jobId);
  if (!job || job.userId !== req.user.id) throw new AppError(404, 'ERUKU_JOB_NOT_FOUND', 'Kaggle 작업을 찾지 못했어요.');
  res.json(ok({ jobId: job.id, status: job.status, error: job.error }));
});
router.get('/kaggle-jobs/:jobId/result', requireAuth, (req, res) => {
  if (!kaggleDevEnabled(req.user)) throw new AppError(403, 'ERUKU_KAGGLE_DEV_DISABLED', 'Kaggle T4 자동 실행은 활성화된 개발 환경에서만 사용할 수 있어요.');
  const job = kaggleJobs.get(req.params.jobId);
  if (!job || job.userId !== req.user.id || job.status !== 'complete' || !job.result) throw new AppError(404, 'ERUKU_RESULT_NOT_READY', 'Kaggle 결과가 아직 준비되지 않았어요.');
  res.type('application/zip').set('Cache-Control', 'no-store').send(job.result);
  job.result = undefined;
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
