import { client } from './client.js';

// POST /api/v1/recipes/analyze-written — 질문에 답해 쓴 글 → { servings, ingredients:[{name,amount}], steps:[string] }
// AI 가 정리하므로 기본 15초보다 오래 기다린다.
export function analyzeWritten({ servings, ingredients, steps }) {
  return client.post('/recipes/analyze-written', { servings, ingredients, steps }, { timeout: 40_000 });
}

// POST /api/v1/recipes/merge-sources — 영상·메모·녹음에서 뽑은 결과 + 직접 쓴 글 → 합친 재료·순서
export function mergeSources({ extracted, written, spoken, memo }) {
  return client.post('/recipes/merge-sources', { extracted, written, spoken, memo }, { timeout: 60_000 });
}

// POST /api/v1/recipes/transcribe — 녹음 파일(Blob) → { text }. 요청 본문이 곧 오디오 바이트다.
export function transcribeAudio(blob) {
  return client.post('/recipes/transcribe', blob, {
    headers: { 'Content-Type': blob.type || 'audio/webm' },
    timeout: 120_000,
  });
}

// POST /api/v1/recipes/read-memo — 손글씨 메모 사진 한 장(Blob) → { title, servings, ingredients:[{raw,name,written,estimate,check}], steps:[string], tip }
export function readMemo(blob) {
  return client.post('/recipes/read-memo', blob, {
    headers: { 'Content-Type': blob.type || 'image/jpeg' },
    timeout: 90_000,
  });
}

// POST /api/v1/recipes/transcribe?segments=1 — 녹음(Blob) → { text, segments:[{start,end,text}] } (구간별 시간 포함)
export function transcribeSegments(blob) {
  return client.post('/recipes/transcribe?segments=1', blob, {
    headers: { 'Content-Type': blob.type || 'audio/wav' },
    timeout: 180_000,
  });
}

// POST /api/v1/recipes/analyze-video — 영상 한 편의 장면 사진 + 받아 쓴 말 → { servings, ingredients, steps, tip, tipAt }
export function analyzeVideo({ name, durationSec, frames, transcript }) {
  return client.post('/recipes/analyze-video', { name, durationSec, frames, transcript }, { timeout: 180_000 });
}

// POST /api/v1/recipes/story-draft — 말로 들려준 이야기(받아 쓴 글) → { title, body }
export function draftStory({ recipeTitle, spoken, tone }) {
  return client.post('/recipes/story-draft', { recipeTitle, spoken, tone }, { timeout: 60_000 });
}
