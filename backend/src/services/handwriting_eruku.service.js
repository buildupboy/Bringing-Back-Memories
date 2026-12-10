import sharp from 'sharp';
import { AppError } from '../utils/AppError.js';
import { recognizeLetter } from './letter_ocr.service.js';

const bad = (code, message, status = 400) => new AppError(status, code, message);
const fail = () => bad('ERUKU_UNAVAILABLE', '손글씨 생성 서버에 연결하지 못했어요.', 503);
const normalize = (s, max) => typeof s === 'string' ? s.normalize('NFC').trim().slice(0, max + 1) : '';

export async function generateEruku({ image, targetText, styleText, ocrConsent, publicTestConsent }, { developerAuthorized = false } = {}) {
  const target = normalize(targetText, 30);
  if (!target || target.length > 30 || /[\r\n]/.test(target)) throw bad('INVALID_TEXT', '새 문장을 한 줄 30자 이내로 입력해 주세요.');
  const match = /^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/]+={0,2})$/.exec(image || '');
  if (!match || match[2].length > 13981016) throw bad('INVALID_IMAGE', '10MB 이하 PNG 또는 JPG 이미지를 선택해 주세요.');
  const bytes = Buffer.from(match[2], 'base64');
  let meta;
  try { meta = await sharp(bytes, { limitInputPixels: 16000000 }).metadata(); }
  catch { throw bad('INVALID_IMAGE', '이미지 파일을 읽지 못했어요.'); }
  if (!bytes.length || bytes.length > 10485760 || !['png', 'jpeg'].includes(meta.format) || `image/${meta.format}` !== match[1] || meta.width < 8 || meta.height < 8 || meta.width * meta.height > 16000000) throw bad('INVALID_IMAGE', '이미지 형식 또는 크기를 확인해 주세요.');

  // A public demo must never receive personal letters. An operator must configure
  // a private Space and token explicitly; no default URL is provided.
  const space = process.env.ERUKU_SPACE_URL;
  let url;
  try { url = new URL(space); } catch { throw fail(); }
  const mode = process.env.ERUKU_SPACE_ADAPTER || 'private';
  const publicTest = mode === 'public-test' && url.hostname === 'heriun-eruku-korean-demo.hf.space';
  const privateSpace = mode === 'private' && url.hostname !== 'heriun-eruku-korean-demo.hf.space' && process.env.ERUKU_PRIVATE_SPACE_CONFIRMED === 'true' && !!process.env.HF_ERUKU_TOKEN;
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.hf.space') || url.username || url.password || url.port || url.pathname !== '/' || url.search || url.hash || (!publicTest && !privateSpace)) throw fail();
  if (publicTest && !developerAuthorized) throw bad('ERUKU_DEVELOPER_ONLY', '공개 시험 서버는 개발자 계정만 사용할 수 있어요.', 403);
  if (publicTest && publicTestConsent !== true) throw bad('ERUKU_TEST_CONSENT', '개인정보가 없는 시험 자료인지 확인해 주세요.', 400);
  if (privateSpace) {
    const id = process.env.ERUKU_SPACE_ID || '';
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*\/[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(id)) throw fail();
    try {
      const check = await fetch(`https://huggingface.co/api/spaces/${id}`, { headers: { Authorization: `Bearer ${process.env.HF_ERUKU_TOKEN}` }, signal: AbortSignal.timeout(15000), redirect: 'error' });
      if (!check.ok) throw fail();
      const info = await check.json();
      if (info.private !== true || info.host !== url.origin) throw fail();
    } catch { throw fail(); }
  }
  const base = url.origin;
  const headers = process.env.HF_ERUKU_TOKEN ? { Authorization: `Bearer ${process.env.HF_ERUKU_TOKEN}` } : {};
  const signal = AbortSignal.timeout(240000);
  // Check included GPU time before OCR so an obviously exhausted GPU quota
  // does not cause an unnecessary OCR call. A separate runs limit may still apply.
  try {
    if (!process.env.HF_ERUKU_TOKEN) throw fail();
    const quotaResponse = await fetch('https://huggingface.co/api/spaces/zero-gpu/quota', { headers, signal, redirect: 'error' });
    if (!quotaResponse.ok) throw fail();
    const quota = await quotaResponse.json();
    if (!Number.isFinite(quota.current)) throw fail();
    if (quota.current < (publicTest ? 180 : 120)) throw bad('ERUKU_QUOTA', '무료 AI 사용 시간이 부족해요. 나중에 다시 시도해 주세요.', 429);
  } catch (err) { if (err instanceof AppError) throw err; throw fail(); }
  let style = normalize(styleText, 100);
  if (!style) {
    if (process.env.ERUKU_OCR_ENABLED !== 'true' || ocrConsent !== true) throw bad('OCR_MANUAL_REQUIRED', '원본 문장을 직접 입력해 주세요. 자동 인식은 현재 사용 설정이 필요해요.', 422);
    try {
      const recognized = await recognizeLetter(bytes, match[1]);
      style = normalize(recognized.text.replace(/\s+/g, ' '), 100);
      if (!style || style.length > 100 || !recognized.fields.length || recognized.fields.some(f => f.confidence == null || f.confidence < 0.8)) throw new Error('low confidence');
    } catch { throw bad('OCR_MANUAL_REQUIRED', '원본 문장을 정확히 인식하지 못했어요. 직접 입력해 주세요.', 422); }
  }
  if (style.length > 100 || /[\r\n]/.test(style)) throw bad('INVALID_TEXT', '원본 문장을 한 줄 100자 이내로 입력해 주세요.');
  try {
    const form = new FormData();
    form.append('files', new Blob([bytes], { type: match[1] }), meta.format === 'png' ? 'reference.png' : 'reference.jpg');
    const upload = await fetch(`${base}/gradio_api/upload`, { method: 'POST', headers, body: form, signal, redirect: 'error' });
    if (!upload.ok) throw fail();
    const [path] = await upload.json();
    if (typeof path !== 'string') throw fail();
    const f = { path, meta: { _type: 'gradio.FileData' } };
    const data = publicTest ? { model_name: 'Eruku', style_image: f, style_text: style, gen_text: target, cfg_scale: 1.5, ink_cfg: 2, steps: 20, seed: 0, bbox_crop: true } : { data: [f, style, target] };
    const call = await fetch(`${base}/gradio_api/call/${publicTest ? 'v2/' : ''}generate`, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal, redirect: 'error' });
    if (!call.ok) throw fail();
    const { event_id: event } = await call.json();
    if (!/^[a-zA-Z0-9_-]{1,100}$/.test(event || '')) throw fail();
    const stream = await fetch(`${base}/gradio_api/call/generate/${event}`, { headers, signal, redirect: 'error' });
    if (!stream.ok) throw fail();
    const body = await stream.text();
    if (body.length > 1000000) throw fail();
    const events = body.split(/\r?\n\r?\n/);
    const error = events.find(x => /^event:\s*error/m.test(x));
    if (error) {
      if (/runs? limit/i.test(error)) throw bad('ERUKU_RUN_LIMIT', '무료 AI 실행 횟수가 모두 소진됐어요. 나중에 다시 시도해 주세요.', 429);
      if (/quota|exceeded|usage limit/i.test(error)) throw bad('ERUKU_QUOTA', 'AI 사용량을 모두 사용했어요. 나중에 다시 시도해 주세요.', 429);
      throw fail();
    }
    const complete = events.find(x => /^event:\s*complete/m.test(x));
    const entry = complete?.match(/^data:\s*(.+)$/m)?.[1];
    const item = entry && JSON.parse(entry)?.[0];
    const outputUrl = new URL(item?.url);
    if (outputUrl.origin !== base || !outputUrl.pathname.startsWith('/gradio_api/file=')) throw fail();
    const output = await fetch(outputUrl, { headers, signal, redirect: 'error' });
    if (!output.ok || Number(output.headers.get('content-length') || 0) > 10485760) throw fail();
    const result = Buffer.from(await output.arrayBuffer());
    if (!result.length || result.length > 10485760) throw fail();
    const png = await sharp(result, { limitInputPixels: 16000000 }).png().toBuffer();
    return { image: `data:image/png;base64,${png.toString('base64')}`, targetText: target, styleText: style };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw fail();
  }
}
