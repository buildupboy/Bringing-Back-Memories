import test from 'node:test';
import assert from 'node:assert/strict';
import { matchOcrRows, normalizeGlyphLabel } from '../handwritingOcr.js';

test('matches OCR text only when the rows and crop counts agree', () => {
  const rows = [{ fileIndex: 0, candidates: [{ label: '', data: 'one' }, { label: '', data: 'two' }] }];
  const match = matchOcrRows(rows, 0, '가 나');
  assert.equal(match.matched, 2);
  assert.deepEqual(match.rows[0].candidates.map(candidate => candidate.label), ['가', '나']);
  assert.equal(rows[0].candidates[0].label, '');
  assert.equal(matchOcrRows(rows, 0, '가').matched, 0);
  assert.equal(matchOcrRows(rows, 0, '가\n나').matched, 0);
  assert.equal(matchOcrRows(rows, 0, '').matched, 0);
});

test('validates one normalized character when saving or editing', () => {
  assert.equal(normalizeGlyphLabel('가'), '가');
  for (const value of ['', ' ', '가나', '1', '.', 'ㄱ']) assert.throws(() => normalizeGlyphLabel(value));
});
