import { client } from './client.js';

// POST /api/v1/photos/transcribe — 녹음 Blob → { text }  (로그인 필요)
export function transcribeRecording(blob) {
  return client.post('/photos/transcribe', blob, {
    headers: { 'Content-Type': blob.type || 'audio/webm' },
    timeout: 60_000,
  });
}

// POST /api/v1/photos/questions — 사진 정보 → { questions: string[] }  (로그인 필요)
export function createMemoryQuestions(info) {
  return client.post('/photos/questions', info, { timeout: 30_000 });
}
