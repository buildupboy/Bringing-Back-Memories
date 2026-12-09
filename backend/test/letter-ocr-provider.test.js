import test from 'node:test';
import assert from 'node:assert/strict';

test('CLOVA OCR request sends the image and returns editable text', async () => {
  process.env.CLOVA_OCR_INVOKE_URL = 'https://test.apigw.ntruss.com/general';
  process.env.CLOVA_OCR_SECRET = 'test-secret';
  const { recognizeLetter } = await import('../src/services/letter_ocr.service.js');
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    assert.equal(url.hostname, 'test.apigw.ntruss.com');
    assert.equal(options.headers['X-OCR-SECRET'], 'test-secret');
    const body = JSON.parse(options.body);
    assert.equal(body.images[0].format, 'png');
    assert.equal(body.images[0].data, Buffer.from('image').toString('base64'));
    return new Response(JSON.stringify({ images: [{ inferResult: 'SUCCESS', fields: [{ inferText: '편지', lineBreak: true, inferConfidence: 0.9, boundingPoly: { vertices: [{ x: 1, y: 2 }, { x: 9, y: 2 }, { x: 9, y: 8 }, { x: 1, y: 8 }] } }, { inferText: '내용' }] }] }), { status: 200 });
  };
  try { assert.deepEqual(await recognizeLetter(Buffer.from('image'), 'image/png'), { text: '편지\n내용', fields: [{ text: '편지', lineBreak: true, confidence: 0.9, vertices: [{ x: 1, y: 2 }, { x: 9, y: 2 }, { x: 9, y: 8 }, { x: 1, y: 8 }] }] }); }
  finally { globalThis.fetch = originalFetch; delete process.env.CLOVA_OCR_INVOKE_URL; delete process.env.CLOVA_OCR_SECRET; }
});
