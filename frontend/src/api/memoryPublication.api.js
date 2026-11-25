import { client } from './client.js';
import { uploadDraftFiles } from './memoryFiles.api.js';

export const publicationKeys = { read: (kind, token) => ['memory-publication', kind, token] };
export function fetchPublishedBooks() { return client.get('/memory-publications/books'); }
export function disableMemoryPublication() { return client.delete('/memory-publications/memory'); }
export function deleteMemoryPublication() { return client.delete('/memory-publications/memory/permanent'); }
export function fetchPublication(kind, token) { return client.get(`/memory-publications/${kind}/${encodeURIComponent(token)}`, { timeout: 120000 }); }
export async function publishMemory(kind, snapshot, onProgress) {
  const storedSnapshot = await uploadDraftFiles(snapshot, onProgress);
  onProgress?.('발행하고 있어요…');
  const body = new Blob([JSON.stringify(storedSnapshot)], { type: 'application/octet-stream' });
  if (body.size > 50 * 1024 * 1024) throw new Error('발행할 데이터가 50MB를 넘어요.');
  return client.post(`/memory-publications/${kind}`, body, { headers: { 'Content-Type': 'application/octet-stream' }, timeout: 120000 });
}
