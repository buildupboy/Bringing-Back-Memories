// 사진첩 AI 기능. 외부 호출은 모두 여기서만 한다. 키는 env 에서만 읽고 응답·로그에 내보내지 않는다.
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const QUESTION_MODEL = 'claude-haiku-5-5';
const STT_MODEL = 'whisper-1';
const MAX_QUESTION_LENGTH = 80;

function requireKey(key, name) {
  if (!key || key.includes('<')) {
    throw new AppError(503, 'AI_NOT_CONFIGURED', `${name} 설정이 서버에 없습니다.`);
  }
}

function extensionFor(mime = '') {
  if (mime.includes('webm')) return 'webm';
  if (mime.includes('mp4') || mime.includes('m4a') || mime.includes('aac')) return 'm4a';
  if (mime.includes('ogg')) return 'ogg';
  if (mime.includes('wav')) return 'wav';
  if (mime.includes('mpeg') || mime.includes('mp3')) return 'mp3';
  return 'webm';
}

// 녹음 → 글. audio 는 Buffer.
export async function transcribeAudio(audio, mime) {
  requireKey(env.openaiApiKey, '음성 인식');
  const form = new FormData();
  form.append('file', new Blob([audio], { type: mime || 'audio/webm' }), `recording.${extensionFor(mime)}`);
  form.append('model', STT_MODEL);
  form.append('language', 'ko');

  const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.openaiApiKey}` },
    body: form,
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) {
    console.error('[ai] STT 실패', response.status);
    throw new AppError(502, 'STT_FAILED', '음성을 글로 바꾸지 못했어요. 잠시 후 다시 시도해 주세요.');
  }
  const body = await response.json();
  return String(body.text ?? '').trim();
}

// 사진 정보 → 추억 질문 3개
export async function generateMemoryQuestions(info) {
  requireKey(env.anthropicApiKey, '질문 생성');
  const facts = [
    info.title && `제목: ${info.title}`,
    info.date && `날짜: ${info.date}`,
    info.place && `장소: ${info.place}`,
    info.people && `인물: ${info.people}`,
  ].filter(Boolean).join('\n') || '(입력된 정보 없음)';

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': env.anthropicApiKey,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: QUESTION_MODEL,
      max_tokens: 300,
      system: '당신은 가족 사진첩을 만드는 사용자를 돕는 인터뷰어입니다. 사진 정보를 바탕으로 그날의 기억을 떠올리게 하는 따뜻한 한국어 질문을 정확히 3개 만듭니다. 각 질문은 한 문장, 80자 이내이며 정보에 없는 사실을 지어내지 않습니다. 반드시 JSON 문자열 배열만 출력합니다.',
      messages: [{ role: 'user', content: `사진 정보:\n${facts}` }],
    }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) {
    console.error('[ai] 질문 생성 실패', response.status);
    throw new AppError(502, 'QUESTION_FAILED', '질문을 만들지 못했어요. 잠시 후 다시 시도해 주세요.');
  }
  const body = await response.json();
  const raw = body.content?.find((part) => part.type === 'text')?.text ?? '';
  const match = raw.match(/\[[\s\S]*\]/);
  let list = [];
  try { list = JSON.parse(match?.[0] ?? '[]'); } catch { list = []; }
  const questions = list
    .filter((item) => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => item && item.length <= MAX_QUESTION_LENGTH)
    .slice(0, 3);
  if (!questions.length) {
    throw new AppError(502, 'QUESTION_FAILED', '질문을 만들지 못했어요. 잠시 후 다시 시도해 주세요.');
  }
  return questions;
}
