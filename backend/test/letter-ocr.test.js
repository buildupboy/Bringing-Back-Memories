import test from 'node:test';
import assert from 'node:assert/strict';
import { textFromResult } from '../src/services/letter_ocr.service.js';

test('OCR result preserves recognized order and line breaks', () => {
  const result = { images: [{ inferResult: 'SUCCESS', fields: [
    { inferText: '안녕', lineBreak: false },
    { inferText: '엄마', lineBreak: true },
    { inferText: '고마워', lineBreak: false },
  ] }] };
  assert.equal(textFromResult(result), '안녕 엄마\n고마워');
});

test('failed OCR response cannot be accepted as recognition', () => {
  assert.throws(() => textFromResult({ images: [{ inferResult: 'FAILURE', fields: [] }] }), { code: 'OCR_FAILED' });
});
