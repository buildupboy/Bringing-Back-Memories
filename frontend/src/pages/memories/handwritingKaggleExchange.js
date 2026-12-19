import { strToU8, unzipSync, zipSync } from 'fflate';
import { LETTER_MAX_LINES } from './handwritingLetter.js';

async function asPng(reference) {
  if (!reference?.data?.startsWith('data:image/')) throw new Error('참고 사진을 먼저 선택해 주세요.');
  const image = new Image();
  image.src = reference.data;
  await image.decode();
  if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > 16_000_000) throw new Error('참고 사진 크기를 확인해 주세요.');
  const scale = Math.min(1, 1800 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(8, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(8, Math.round(image.naturalHeight * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('참고 사진을 처리하지 못했어요.');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob || blob.size > 10 * 1024 * 1024) throw new Error('변환한 참고 사진이 10MB를 넘어요.');
  return new Uint8Array(await blob.arrayBuffer());
}

function toBase64(bytes) {
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  return btoa(binary);
}

export async function makeKaggleRequest(reference, styleText, lines, requestId = crypto.randomUUID()) {
  const style = String(styleText || '').normalize('NFC').trim();
  const targets = lines.map(line => String(line || '').normalize('NFC').trim());
  if (!style || Array.from(style).length > 100) throw new Error('사진에 적힌 문장을 1~100자로 확인해 주세요.');
  if (!targets.length || targets.length > LETTER_MAX_LINES || targets.some(line => !line || Array.from(line).length > 30 || /[\r\n]/.test(line))) throw new Error(`생성할 문장은 줄당 1~30자, 최대 ${LETTER_MAX_LINES}줄로 입력해 주세요.`);
  const request = { version: 1, type: 're-eruku-batch-request', requestId, styleText: style, lines: targets };
  const bytes = zipSync({ 'request.json': strToU8(JSON.stringify(request)), 'reference.png': await asPng(reference) }, { level: 0 });
  return { request, bytes };
}

export async function readKaggleResult(bytes, { requestId, lines: expectedLines }) {
  const files = unzipSync(bytes);
  if (Object.keys(files).length > LETTER_MAX_LINES + 1 || !files['manifest.json']) throw new Error('Kaggle 결과 ZIP 형식이 올바르지 않아요.');
  let manifest;
  try { manifest = JSON.parse(new TextDecoder().decode(files['manifest.json'])); }
  catch { throw new Error('결과 정보(manifest.json)를 읽지 못했어요.'); }
  if (manifest.version !== 1 || manifest.type !== 're-eruku-batch-result' || manifest.requestId !== requestId || !Array.isArray(manifest.lines) || manifest.lines.length !== expectedLines.length || manifest.lines.length > LETTER_MAX_LINES) throw new Error('현재 편지 요청과 맞는 Kaggle 결과가 아니에요. 요청 ZIP을 다시 확인해 주세요.');
  const result = [];
  for (let index = 0; index < expectedLines.length; index++) {
    const entry = manifest.lines[index];
    const expectedFile = `images/line-${String(index + 1).padStart(2, '0')}.png`;
    const raw = files[expectedFile];
    if (entry.index !== index + 1 || entry.text !== expectedLines[index] || entry.file !== expectedFile || !raw || raw.length < 24 || raw.length > 10 * 1024 * 1024 || String.fromCharCode(...raw.subarray(0, 8)) !== '\x89PNG\r\n\x1a\n') throw new Error(`${index + 1}번째 줄 결과가 요청과 다르거나 PNG가 손상됐어요.`);
    const data = `data:image/png;base64,${toBase64(raw)}`;
    const image = new Image();
    image.src = data;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > 16_000_000) throw new Error(`${index + 1}번째 결과 이미지를 확인해 주세요.`);
    result.push({ text: entry.text, image: data });
  }
  return result;
}
