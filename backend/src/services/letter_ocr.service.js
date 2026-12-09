import { randomUUID } from 'node:crypto';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const formats = { 'image/jpeg': 'jpg', 'image/png': 'png' };
export function textFromResult(result) {
  const image = result?.images?.[0];
  if (image?.inferResult !== 'SUCCESS' || !Array.isArray(image.fields)) throw new AppError(502, 'OCR_FAILED', '글자를 인식하지 못했어요. 이미지를 확인해 주세요.');
  return image.fields.map(field => typeof field.inferText === 'string' ? field.inferText + (field.lineBreak ? '\n' : ' ') : '').join('').trim();
}
export async function recognizeLetter(buffer, mime) {
  if (!env.clovaOcrUrl || !env.clovaOcrSecret) throw new AppError(503, 'OCR_NOT_CONFIGURED', '글자 인식 서비스가 아직 연결되지 않았어요.');
  let url;
  try { url = new URL(env.clovaOcrUrl); } catch { throw new AppError(503, 'OCR_NOT_CONFIGURED', '글자 인식 서비스 설정을 확인해 주세요.'); }
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.apigw.ntruss.com') || url.username || url.password || url.port) throw new AppError(503, 'OCR_NOT_CONFIGURED', '글자 인식 서비스 설정을 확인해 주세요.');
  const format = formats[mime];
  if (!format || !Buffer.isBuffer(buffer) || !buffer.length) throw new AppError(400, 'INVALID_IMAGE', 'JPG 또는 PNG 이미지를 선택해 주세요.');
  let response;
  try {
    response = await fetch(url, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(30000),
      headers: { 'Content-Type': 'application/json', 'X-OCR-SECRET': env.clovaOcrSecret },
      body: JSON.stringify({ version: 'V2', requestId: randomUUID(), timestamp: Date.now(), lang: 'ko', images: [{ format, name: 'letter', data: buffer.toString('base64') }] }),
    });
  } catch { throw new AppError(502, 'OCR_UNAVAILABLE', '글자 인식 서비스에 연결하지 못했어요. 다시 시도해 주세요.'); }
  if (!response.ok) throw new AppError(502, 'OCR_FAILED', '글자 인식 요청에 실패했어요. 잠시 후 다시 시도해 주세요.');
  let result;
  try { result = await response.json(); } catch { throw new AppError(502, 'OCR_FAILED', '글자 인식 결과를 읽지 못했어요.'); }
  const text = textFromResult(result);
  const fields = result.images[0].fields.slice(0, 2000).map(field => ({
    text: typeof field.inferText === 'string' ? field.inferText.slice(0, 200) : '',
    lineBreak: field.lineBreak === true,
    confidence: Number.isFinite(field.inferConfidence) ? field.inferConfidence : null,
    vertices: Array.isArray(field.boundingPoly?.vertices) && field.boundingPoly.vertices.length === 4
      ? field.boundingPoly.vertices.map(({ x, y }) => ({ x, y })) : [],
  })).filter(field => field.vertices.length === 4 && field.vertices.every(point => Number.isFinite(point.x) && Number.isFinite(point.y)));
  return { text, fields };
}
