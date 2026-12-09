import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

export async function generateHandwritingGlyph(character, reference) {
  if (!env.openaiApiKey) throw new AppError(503, 'AI_NOT_CONFIGURED', '손글씨 생성 서비스를 사용할 수 없어요.');
  const form = new FormData();
  form.append('model', 'gpt-image-2.5-sunburst');
  form.append('image', new Blob([Buffer.from(reference.split(',')[1], 'base64')], { type: 'image/jpeg' }), 'handwriting.jpg');
  form.append('size', '1024x1024');
  form.append('quality', 'low');
  form.append('prompt', `Create exactly one Korean Hangul syllable "${character}" as a single isolated black handwritten character on a plain white background. Match the handwriting style in the reference image. Show the correct strokes. No other characters, labels, decorations or borders.`);
  let response;
  try { response = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { Authorization: `Bearer ${env.openaiApiKey}` }, body: form, signal: AbortSignal.timeout(180_000) }); }
  catch { throw new AppError(502, 'AI_UNAVAILABLE', '손글씨 생성 서비스에 연결하지 못했어요.'); }
  if (!response.ok) throw new AppError(502, 'AI_FAILED', '손글씨를 생성하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
  const result = await response.json().catch(() => null);
  const data = result?.data?.[0]?.b64_json;
  if (typeof data !== 'string' || !/^[A-Za-z0-9+/=]+$/.test(data) || data.length > 12_000_000) throw new AppError(502, 'AI_FAILED', '생성된 이미지를 읽지 못했어요.');
  return { character, data: `data:image/png;base64,${data}` };
}
