// AI 복원 서비스 테스트. 실제 OpenAI 를 호출하지 않는다: 가짜 키 + 가짜 fetch 만 쓴다.
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.OPENAI_API_KEY = 'test-key-not-real';
const { restoreImage, buildRestorePrompt, canRestoreMime } = await import('../src/services/ai/restore.js');
const { priceAlbumExtras } = await import('../src/services/albumPricing.js');

test('복원 옵션이 프롬프트에 반영되고 알 수 없는 옵션은 무시된다', () => {
  const prompt = buildRestorePrompt(['color', 'face', 'unknown']);
  assert.match(prompt, /밝기와 색감/);
  assert.match(prompt, /얼굴/);
  assert.doesNotMatch(prompt, /흠집/);
  assert.throws(() => buildRestorePrompt(['unknown']), { code: 'RESTORE_OPTION_REQUIRED' });
});

test('지원 형식만 복원한다', () => {
  assert.equal(canRestoreMime('image/jpeg'), true);
  assert.equal(canRestoreMime('image/gif'), false);
});

test('복원 요청은 이미지와 프롬프트를 보내고 결과 이미지를 돌려준다', async () => {
  const original = globalThis.fetch;
  let seen;
  globalThis.fetch = async (url, init) => {
    seen = { url, init };
    return new Response(JSON.stringify({ data: [{ b64_json: Buffer.from('restored').toString('base64') }] }), { status: 200 });
  };
  try {
    const out = await restoreImage(Buffer.from('orig'), 'image/jpeg', ['color']);
    assert.equal(seen.url, 'https://api.openai.com/v1/images/edits');
    assert.equal(seen.init.headers.authorization, 'Bearer test-key-not-real');
    assert.ok(seen.init.body.get('image'));
    assert.equal(out.buffer.toString(), 'restored');
  } finally { globalThis.fetch = original; }
});

test('AI 서버 오류는 알맞은 에러 코드로 바뀐다', async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response('{}', { status: 429 });
    await assert.rejects(restoreImage(Buffer.from('a'), 'image/png', ['color']), { code: 'RESTORE_RATE_LIMIT' });
    globalThis.fetch = async () => new Response('{}', { status: 500 });
    await assert.rejects(restoreImage(Buffer.from('a'), 'image/png', ['color']), { code: 'RESTORE_FAILED' });
  } finally { globalThis.fetch = original; }
});

test('전문가 복원은 사진당 요금으로 계산된다', () => {
  const options = [{ kind: 'expert_restore', code: 'expert_restore', price_delta: 5000, included_qty: 0 }];
  const { items, once } = priceAlbumExtras(options, { expertCount: 3 });
  assert.equal(items.find((item) => item.key === 'expert').amount, 15000);
  assert.equal(once, 15000);
});

test('성공한 뒤 다시 복원한 횟수는 회당 요금으로 계산된다', () => {
  const options = [{ kind: 'restore_retry', code: 'restore_retry', price_delta: 1000, included_qty: 0 }];
  const { items, once } = priceAlbumExtras(options, { retryCount: 2 });
  assert.equal(items.find((item) => item.key === 'retry').amount, 2000);
  assert.equal(once, 2000);
});
