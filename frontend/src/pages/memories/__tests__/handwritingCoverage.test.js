import test from 'node:test';
import assert from 'node:assert/strict';
import { handwritingCoverage } from '../handwritingCoverage.js';

test('counts unique Hangul and positional jamo including compound finals', () => {
  const result = handwritingCoverage('각 각 갃 뛟!');
  assert.equal(result.syllableCount, 3);
  assert.deepEqual(result.groups.map(group => group.found), [2, 2, 3]);
  assert.equal(result.groups[2].missing.includes('ㄳ'), false);
  assert.equal(result.groups[2].missing.includes('ㄹ'), true);
});

test('normalizes decomposed Hangul and ignores punctuation', () => {
  const result = handwritingCoverage('가 가 !');
  assert.equal(result.syllableCount, 1);
  assert.deepEqual(result.groups.map(group => group.found), [1, 1, 0]);
});
