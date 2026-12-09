import { client } from './client.js';
import { uploadDraftFiles } from './memoryFiles.api.js';

export const memoryBackupKeys = { draft: type => ['memory-backup', type] };
export function fetchMemoryBackup(type) { return client.get(`/memory-backups/${type}`, { timeout: 120000 }); }
export async function saveMemoryBackup(type, draft, onProgress, uploadedFiles) {
  const storedDraft = await uploadDraftFiles(draft, onProgress, uploadedFiles);
  onProgress?.('초안을 저장하고 있어요…');
  const body = new Blob([JSON.stringify({ version: 1, type, draft: storedDraft })], { type: 'application/octet-stream' });
  if (body.size > 50 * 1024 * 1024) throw new Error('초안 크기가 50MB를 넘어 서버에 저장할 수 없어요.');
  return client.put(`/memory-backups/${type}`, body, { headers: { 'Content-Type': 'application/octet-stream' }, timeout: 120000 });
}
