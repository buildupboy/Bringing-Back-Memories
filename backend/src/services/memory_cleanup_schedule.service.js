import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const DAY = 24 * 60 * 60 * 1000;
const backend = fileURLToPath(new URL('../../', import.meta.url));
const script = fileURLToPath(new URL('../../scripts/memory-cleanup-preview.js', import.meta.url));

// Child process isolates a failed scan from API requests. The scanner also has
// an exclusive local lock. No deletion switch is accepted by either process.
export function startMemoryCleanupSchedule({ run = () => spawn(process.execPath, [script], { cwd: backend, windowsHide: true, stdio: 'inherit' }), delay = 60_000, interval = DAY } = {}) {
  let stopped = false;
  let timer;
  let child;
  const schedule = wait => { timer = setTimeout(tick, wait); timer.unref?.(); };
  const tick = () => {
    if (stopped) return;
    try {
      child = run();
      child.once('error', () => console.error('[RE] Memory cleanup preview could not start.'));
      child.once('close', () => { child = undefined; if (!stopped) schedule(interval); });
    } catch {
      console.error('[RE] Memory cleanup preview could not start.');
      schedule(interval);
    }
  };
  schedule(delay);
  return () => { stopped = true; clearTimeout(timer); child?.kill(); };
}
