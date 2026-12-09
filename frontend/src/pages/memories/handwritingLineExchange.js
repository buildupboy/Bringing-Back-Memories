import { zipSync, strToU8 } from 'fflate';

export function validateLineRequest(styleText, targetText) {
  const style = String(styleText || '').normalize('NFC').trim();
  const target = String(targetText || '').normalize('NFC').trim();
  if (!style || Array.from(style).length > 100) throw new Error('참조 문장을 1~100자로 입력해 주세요.');
  if (!target || Array.from(target).length > 30) throw new Error('새 문장은 1~30자로 입력해 주세요.');
  if (!/^[가-힣a-zA-Z0-9 .,!?·'"()\-]+$/u.test(target)) throw new Error('새 문장은 한글, 영문, 숫자와 기본 문장부호만 사용할 수 있어요.');
  return { style, target };
}

export async function makeLineRequest(reference, styleText, targetText) {
  const { style, target } = validateLineRequest(styleText, targetText);
  if (!reference?.data?.startsWith('data:image/png;base64,')) throw new Error('먼저 손글씨 한 줄을 선택해 주세요.');
  const response = await fetch(reference.data);
  const image = new Uint8Array(await (await response.blob()).arrayBuffer());
  if (!image.length || image.length > 10 * 1024 * 1024) throw new Error('참조 이미지가 너무 크거나 비어 있어요.');
  const request = { version: 1, type: 're-handwriting-line-request', requestId: crypto.randomUUID(), styleText: style, targetText: target };
  return { request, bytes: zipSync({ 'request.json': strToU8(JSON.stringify(request)), 'reference.png': image }, { level: 0 }) };
}
