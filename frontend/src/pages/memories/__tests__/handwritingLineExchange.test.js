import test from 'node:test';
import assert from 'node:assert/strict';
import { unzipSync, strFromU8 } from 'fflate';
import { makeLineRequest, validateLineRequest } from '../handwritingLineExchange.js';

test('validates short target text and requires a reference transcription', () => {
  assert.deepEqual(validateLineRequest('오늘도 웃어요.', '사랑해'), { style: '오늘도 웃어요.', target: '사랑해' });
  assert.throws(() => validateLineRequest('', '사랑해'));
  assert.throws(() => validateLineRequest('참조', '가'.repeat(31)));
  assert.throws(() => validateLineRequest('참조', '사랑해😀'));
});

test('exports reference image and explicit request metadata', async () => {
  const { bytes, request } = await makeLineRequest({ data: 'data:image/png;base64,iVBORw0KGgo=' }, '참조 문장', '사랑해');
  const files = unzipSync(bytes);
  assert.deepEqual(Object.keys(files).sort(), ['reference.png', 'request.json']);
  assert.deepEqual(JSON.parse(strFromU8(files['request.json'])), request);
  assert.equal(request.targetText, '사랑해');
});
