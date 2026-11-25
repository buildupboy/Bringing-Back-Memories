import { client } from './client.js';

const fileData = /^data:(?:(?:image|audio|video)\/[a-z0-9.+-]+|application\/octet-stream);base64,/i;

export async function uploadDraftFiles(value, onProgress) {
  const uploaded = new Map();
  let index = 0;
  let totalSize = 0;
  async function transform(item) {
    if (typeof item === 'string' && fileData.test(item)) {
      const response = await fetch(item);
      if (!response.ok) throw new Error('파일을 읽지 못했어요.');
      const blob = await response.blob();
      if (blob.size > 50 * 1024 * 1024) throw new Error('파일 하나는 50MB 이하여야 해요.');
      totalSize += blob.size;
      if (totalSize > 100 * 1024 * 1024) throw new Error('초안에 포함된 파일의 총 크기는 100MB 이하여야 해요.');
      if (uploaded.has(item)) return uploaded.get(item);
      const current = ++index;
      onProgress?.(`파일 ${current} 업로드 중…`);
      const reference = await client.post('/memory-files', blob, {
        headers: { 'Content-Type': 'application/octet-stream', 'X-Memory-File-Type': blob.type },
        timeout: 120000,
        onUploadProgress: event => { if (event.total) onProgress?.(`파일 ${current} 업로드 중… ${Math.round(event.loaded / event.total * 100)}%`); },
      });
      uploaded.set(item, reference);
      return reference;
    }
    if (Array.isArray(item)) { const next = []; for (const entry of item) next.push(await transform(entry)); return next; }
    if (item && typeof item === 'object') { const next = {}; for (const [key, entry] of Object.entries(item)) next[key] = await transform(entry); return next; }
    return item;
  }
  return transform(value);
}
