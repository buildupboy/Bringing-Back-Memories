import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { generateEruku } from '../src/services/handwriting_eruku.service.js';
import { isErukuDeveloper } from '../src/routes/handwriting_eruku.routes.js';

const input = await sharp({ create: { width: 20, height: 12, channels: 3, background: 'black' } }).png().toBuffer();
const webp = await sharp(input).webp().toBuffer();
const payload = { image: `data:image/png;base64,${input.toString('base64')}`, targetText: '사랑해', styleText: '안녕하세요' };
const originalFetch = globalThis.fetch;
const keys = ['ERUKU_SPACE_URL', 'ERUKU_SPACE_ID', 'ERUKU_PRIVATE_SPACE_CONFIRMED', 'HF_ERUKU_TOKEN', 'ERUKU_OCR_ENABLED', 'ERUKU_SPACE_ADAPTER', 'ERUKU_DEVELOPER_USER_ID'];
const original = Object.fromEntries(keys.map(k => [k, process.env[k]]));
test.afterEach(() => { globalThis.fetch = originalFetch; for (const key of keys) { if (original[key] === undefined) delete process.env[key]; else process.env[key] = original[key]; } });
function configured() { process.env.ERUKU_SPACE_ADAPTER = 'private'; process.env.ERUKU_SPACE_URL = 'https://example-private.hf.space'; process.env.ERUKU_SPACE_ID = 'example/private'; process.env.ERUKU_PRIVATE_SPACE_CONFIRMED = 'true'; process.env.ERUKU_OCR_ENABLED = 'false'; process.env.HF_ERUKU_TOKEN = 'test-token'; }
const privateInfo = () => Response.json({ private: true, host: 'https://example-private.hf.space' });
test('blocks known public demo before any external call', async () => {
  configured(); process.env.ERUKU_SPACE_URL = 'https://heriun-eruku-korean-demo.hf.space';
  globalThis.fetch = () => { throw new Error('unexpected network'); };
  await assert.rejects(generateEruku(payload), e => e.code === 'ERUKU_UNAVAILABLE');
});
test('public test mode rejects other accounts before any network call', async () => {
  process.env.ERUKU_SPACE_URL = 'https://heriun-eruku-korean-demo.hf.space';
  process.env.ERUKU_SPACE_ADAPTER = 'public-test';
  globalThis.fetch = () => { throw new Error('unexpected network'); };
  await assert.rejects(generateEruku(payload), e => e.code === 'ERUKU_DEVELOPER_ONLY');
});
test('public test mode requires explicit confirmation', async () => {
  process.env.ERUKU_SPACE_URL = 'https://heriun-eruku-korean-demo.hf.space';
  process.env.ERUKU_SPACE_ADAPTER = 'public-test';
  globalThis.fetch = () => { throw new Error('unexpected network'); };
  await assert.rejects(generateEruku(payload, { developerAuthorized: true }), e => e.code === 'ERUKU_TEST_CONSENT');
});
test('developer identity uses the authenticated UUID and rejects demo users', () => {
  process.env.ERUKU_DEVELOPER_USER_ID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
  assert.equal(isErukuDeveloper({ id: process.env.ERUKU_DEVELOPER_USER_ID }), true);
  assert.equal(isErukuDeveloper({ id: process.env.ERUKU_DEVELOPER_USER_ID, isDemo: true }), false);
  assert.equal(isErukuDeveloper({ id: 'other' }), false);
});
test('developer can send different test text and image with explicit confirmation', async () => {
  configured(); process.env.ERUKU_SPACE_URL = 'https://heriun-eruku-korean-demo.hf.space'; process.env.ERUKU_SPACE_ADAPTER = 'public-test';
  let count = 0;
  globalThis.fetch = async (_url, options) => {
    count++;
    if (count === 1) return Response.json({ current: 300 });
    if (count === 2) return Response.json(['/tmp/reference.png']);
    if (count === 3) { assert.equal(JSON.parse(options.body).gen_text, '고마워'); return Response.json({ event_id: 'abc' }); }
    if (count === 4) return new Response('event: complete\ndata: [{"url":"https://heriun-eruku-korean-demo.hf.space/gradio_api/file=out.webp"}]\n\n');
    return new Response(webp);
  };
  const result = await generateEruku({ ...payload, targetText: '고마워', publicTestConsent: true }, { developerAuthorized: true });
  assert.equal(result.targetText, '고마워');
});
test('rejects a Space that Hugging Face reports as public before image upload', async () => {
  configured(); let calls = 0;
  globalThis.fetch = async () => { calls++; return Response.json({ private: false, host: 'https://example-private.hf.space' }); };
  await assert.rejects(generateEruku(payload), e => e.code === 'ERUKU_UNAVAILABLE');
  assert.equal(calls, 1);
});
test('does not call paid OCR without operator and user consent', async () => {
  configured(); let count = 0; globalThis.fetch = async () => ++count === 1 ? privateInfo() : Response.json({ current: 300 });
  await assert.rejects(generateEruku({ ...payload, styleText: '' }), e => e.code === 'OCR_MANUAL_REQUIRED');
});
test('converts model WebP to PNG with private server mocked', async () => {
  configured(); let count = 0;
  globalThis.fetch = async () => {
    count++;
    if (count === 1) return privateInfo();
    if (count === 2) return Response.json({ current: 300 });
    if (count === 3) return Response.json(['/tmp/reference.png']);
    if (count === 4) return Response.json({ event_id: 'abc123' });
    if (count === 5) return new Response('event: complete\ndata: [{"url":"https://example-private.hf.space/gradio_api/file=out.webp"}]\n\n');
    return new Response(webp);
  };
  const result = await generateEruku(payload);
  const bytes = Buffer.from(result.image.split(',')[1], 'base64');
  assert.equal((await sharp(bytes).metadata()).format, 'png');
  assert.equal(result.targetText, '사랑해');
});
test('reports GPU quota exhaustion', async () => {
  configured(); let count = 0;
  globalThis.fetch = async () => ++count === 1 ? privateInfo() : count === 2 ? Response.json({ current: 300 }) : count === 3 ? Response.json(['/tmp/ref.png']) : count === 4 ? Response.json({ event_id: 'abc' }) : new Response('event: error\ndata: {"error":"ZeroGPU quota exceeded"}\n\n');
  await assert.rejects(generateEruku(payload), e => e.code === 'ERUKU_QUOTA' && e.status === 429);
});
test('reports run count limit separately from GPU time limit', async () => {
  configured(); let count = 0;
  globalThis.fetch = async () => ++count === 1 ? privateInfo() : count === 2 ? Response.json({ current: 300 }) : count === 3 ? Response.json(['/tmp/ref.png']) : count === 4 ? Response.json({ event_id: 'abc' }) : new Response('event: error\ndata: {"error":"You have exceeded your ZeroGPU runs limit"}\n\n');
  await assert.rejects(generateEruku(payload), e => e.code === 'ERUKU_RUN_LIMIT' && e.status === 429);
});
test('rejects unverified lengthy target text before network', async () => {
  await assert.rejects(generateEruku({ ...payload, targetText: '가'.repeat(31) }), e => e.code === 'INVALID_TEXT');
});
test('blocks generation before upload when included quota is insufficient', async () => {
  configured(); let count = 0;
  globalThis.fetch = async () => ++count === 1 ? privateInfo() : Response.json({ current: 119 });
  await assert.rejects(generateEruku(payload), e => e.code === 'ERUKU_QUOTA');
  assert.equal(count, 2);
});
test('rejects invalid image before network', async () => {
  await assert.rejects(generateEruku({ ...payload, image: 'data:image/png;base64,aGVsbG8=' }), e => e.code === 'INVALID_IMAGE');
});
