// 사진 복원 AI. OpenAI 이미지 편집 API 를 쓴다. 공급자를 바꿀 때는 이 파일만 고친다.
// 키는 backend/.env 의 OPENAI_API_KEY. 테스트에서는 fetch 를 가짜로 바꿔 쓰고 실제 키로 호출하지 않는다.
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';

const API_URL = 'https://api.openai.com/v1/images/edits';
const INPUT_EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

// 사진첩 화면의 복원 옵션(albumRestoration.js 의 RESTORE_OPTIONS)과 같은 id
export const RESTORE_OPTION_PROMPTS = Object.freeze({
  color: '밝기와 색감을 자연스럽게 보정하고 노이즈를 줄인다.',
  scratch: '흠집, 얼룩, 접힌 자국 같은 손상을 지운다.',
  face: '흐릿한 인물 얼굴의 디테일을 선명하게 하되 본래 얼굴 모습은 바꾸지 않는다.',
  resolution: '전체 선명도와 해상도를 높인다.',
});

export const isRestoreConfigured = () => Boolean(env.openaiApiKey);
export const canRestoreMime = (mime) => Boolean(INPUT_EXT[String(mime ?? '').split(';')[0].trim().toLowerCase()]);

export function buildRestorePrompt(options) {
  const steps = options.map((option) => RESTORE_OPTION_PROMPTS[option]).filter(Boolean);
  if (!steps.length) throw new AppError(400, 'RESTORE_OPTION_REQUIRED', '복원 옵션을 선택해 주세요.');
  return [
    '오래된 가족 사진을 복원한다. 아래 작업만 수행한다.',
    ...steps.map((step, index) => `${index + 1}. ${step}`),
    '인물, 구도, 배경, 표정, 옷차림은 원본 그대로 유지하고 새로운 사물이나 사람을 만들어 넣지 않는다. 글자와 무늬도 바꾸지 않는다.',
  ].join('\n');
}

// 복원한 이미지를 { buffer, mime } 으로 돌려준다.
export async function restoreImage(buffer, mime, options) {
  if (!isRestoreConfigured()) throw new AppError(503, 'RESTORE_NOT_CONFIGURED', '서버에 AI 복원 키가 설정되지 않았어요.');
  const base = String(mime ?? '').split(';')[0].trim().toLowerCase();
  const ext = INPUT_EXT[base];
  if (!ext) throw new AppError(400, 'UNSUPPORTED_IMAGE', 'JPG · PNG · WEBP 사진만 복원할 수 있어요.');

  const form = new FormData();
  form.append('model', env.openaiRestoreModel);
  form.append('image', new Blob([buffer], { type: base }), `photo.${ext}`);
  form.append('prompt', buildRestorePrompt(options));
  if (env.openaiRestoreModel.startsWith('gpt-image-1')) form.append('input_fidelity', 'high'); // 구형 모델 전용 옵션
  form.append('size', 'auto');
  form.append('n', '1');

  let res;
  try {
    res = await fetch(API_URL, {
      method: 'POST',
      headers: { authorization: `Bearer ${env.openaiApiKey}` },
      body: form,
      signal: AbortSignal.timeout(180_000),
    });
  } catch {
    throw new AppError(502, 'RESTORE_UNREACHABLE', 'AI 복원 서버에 연결하지 못했어요.');
  }
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) throw new AppError(502, 'RESTORE_KEY_INVALID', 'AI 복원 키에 접근할 수 없어요.');
    if (res.status === 429) throw new AppError(502, 'RESTORE_RATE_LIMIT', 'AI 사용량 한도에 걸렸어요. 잠시 뒤 다시 시도해 주세요.');
    // 원인을 알 수 있게 OpenAI 가 알려 준 오류(코드·메시지)를 서버 로그에 남긴다. 키와 사진 내용은 남기지 않는다.
    const body = await res.json().catch(() => null);
    const reason = body?.error ?? {};
    console.error('[restore] OpenAI', res.status, reason.code ?? reason.type ?? '', String(reason.message ?? '').slice(0, 300));
    const failure = new AppError(502, 'RESTORE_FAILED', 'AI 복원에 실패했어요.');
    failure.detail = `http_${res.status}${reason.code ? `:${reason.code}` : ''}`;
    throw failure;
  }
  try {
    const data = await res.json();
    return { buffer: Buffer.from(data.data[0].b64_json, 'base64'), mime: 'image/png' };
  } catch {
    throw new AppError(502, 'RESTORE_BAD_RESPONSE', 'AI 복원 결과를 읽지 못했어요.');
  }
}
