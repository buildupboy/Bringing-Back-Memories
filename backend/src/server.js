import app from './app.js';
import { env } from './config/env.js';
import { startMemoryCleanupSchedule } from './services/memory_cleanup_schedule.service.js';

app.listen(env.port, () => {
  if (env.memoryCleanupPreviewEnabled) startMemoryCleanupSchedule();
  console.log(`[RE] API server → http://localhost:${env.port}/api/v1/health`);
});
