import { createHash, randomUUID } from 'node:crypto';
import { mkdir, open, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { env } from '../src/config/env.js';
import { supabase } from '../src/lib/supabase.js';
import * as repository from '../src/repositories/memory_cleanup.repository.js';
import { scanMemoryCleanup } from '../src/services/memory_cleanup_preview.service.js';

const directory = fileURLToPath(new URL('../.local/', import.meta.url));
const statePath = fileURLToPath(new URL('../.local/memory-cleanup-preview.json', import.meta.url));
const lockPath = fileURLToPath(new URL('../.local/memory-cleanup-preview.lock', import.meta.url));
let lock;
let tempPath;

async function run() {
  if (!supabase || !env.supabaseUrl) throw new Error('CONFIG_INVALID');
  await mkdir(directory, { recursive: true, mode: 0o700 });
  try { lock = await open(lockPath, 'wx', 0o600); }
  catch (error) { if (error.code === 'EEXIST') throw new Error('PREVIEW_LOCKED'); throw error; }
  let state;
  try { state = JSON.parse(await readFile(statePath, 'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw new Error('STATE_READ_FAILED'); }
  const { state: next, report } = await scanMemoryCleanup({ repository, projectUrl: env.supabaseUrl, state });
  // Hashes, timestamps and sizes only; no owner IDs, file paths or contents.
  tempPath = `${statePath}.${randomUUID()}.tmp`;
  await writeFile(tempPath, JSON.stringify({ ...next, lastReport: report }, null, 2), { flag: 'wx', mode: 0o600 });
  await rename(tempPath, statePath);
  tempPath = undefined;
  console.log(JSON.stringify({ ...report, scannedAt: next.lastRunAt, projectFingerprint: createHash('sha256').update(env.supabaseUrl).digest('hex').slice(0, 12) }, null, 2));
}

try { await run(); }
catch (error) {
  const raw = error.message || '';
  const code = /^[A-Z_]{3,60}$/.test(raw) ? raw : 'PREVIEW_FAILED';
  console.error(JSON.stringify({ dryRun: true, deletionEnabled: false, complete: false, code }));
  process.exitCode = 1;
} finally {
  if (tempPath) await unlink(tempPath).catch(() => {});
  if (lock) { await lock.close(); await unlink(lockPath).catch(() => {}); }
}
