// 음성 → 글(받아쓰기). Anthropic 에는 음성 인식이 없어 OpenAI 의 음성 인식 API 를 쓴다.
// 공급자를 바꿀 때는 이 파일만 고친다. 키는 backend/.env 의 OPENAI_API_KEY.
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';

const API_URL = 'https://api.openai.com/v1/audio/transcriptions';
const EXT = { 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav' };

// timestamps=true 면 구간별 시작·끝 시간이 있는 결과(segments)도 같이 돌려준다 (whisper-1 만 지원)
export async function transcribe(buffer, mime, { timestamps = false } = {}) {
  if (!env.openaiApiKey) {
    throw new AppError(503, 'STT_NOT_CONFIGURED', '음성 인식 키가 설정되지 않았습니다. backend/.env 의 OPENAI_API_KEY 를 확인하세요.');
  }
  const base = String(mime ?? '').split(';')[0].trim().toLowerCase();
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: base || 'audio/webm' }), `voice.${EXT[base] ?? 'webm'}`);
  form.append('model', env.openaiTranscribeModel);
  form.append('language', 'ko');
  if (timestamps) form.append('response_format', 'verbose_json');
  // 요리 말투(양·재료)를 잘 받아 적도록 힌트를 준다
  form.append('prompt', '한국 가정식 요리 설명입니다. 재료와 양, 불 세기, 시간을 말합니다.');

  let res;
  try {
    res = await fetch(API_URL, {
      method: 'POST',
      headers: { authorization: `Bearer ${env.openaiApiKey}` },
      body: form,
      signal: AbortSignal.timeout(120_000),
    });
  } catch {
    throw new AppError(502, 'STT_UNREACHABLE', '음성 인식 서버에 연결하지 못했습니다.');
  }
  if (!res.ok) {
    console.error('[stt] 호출 실패', res.status, await res.text().catch(() => ''));
    throw new AppError(502, 'STT_FAILED', '음성을 글로 바꾸지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
  }
  const data = await res.json();
  const text = String(data.text ?? '').trim();
  if (!timestamps) return text;
  const segments = (Array.isArray(data.segments) ? data.segments : [])
    .map((s) => ({ start: Math.round(Number(s.start) || 0), end: Math.round(Number(s.end) || 0), text: String(s.text ?? '').trim() }))
    .filter((s) => s.text);
  return { text, segments };
}
