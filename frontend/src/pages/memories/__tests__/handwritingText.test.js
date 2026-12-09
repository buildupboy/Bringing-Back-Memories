import test from 'node:test';
import assert from 'node:assert/strict';
import { glyphMap, handwritingCoverageForText } from '../handwritingText.js';

test('normalizes and counts unique Hangul while preserving whitespace and punctuation', () => {
  const glyphs = [{ label: '가', data: 'original' }];
  assert.deepEqual(handwritingCoverageForText('가 가, 나!\n나', glyphs), { present: ['가'], missing: ['나'] });
});

test('prefers original glyphs regardless of AI insertion order', () => {
  const original = { label: '가', data: 'original' };
  const ai = { label: '가', data: 'generated', source: 'ai' };
  assert.equal(glyphMap([original, ai]).get('가'), original);
  assert.equal(glyphMap([ai, original]).get('가'), original);
  assert.deepEqual(handwritingCoverageForText('가나다', [ai]), { present: ['가'], missing: ['나', '다'] });
});
