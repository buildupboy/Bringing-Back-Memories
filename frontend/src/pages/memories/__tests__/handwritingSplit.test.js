import test from 'node:test';
import assert from 'node:assert/strict';
import { splitCharacters, splitRanges } from '../handwritingSplit.js';

for (const [text, count] of [['사랑하는', 4], ['가족에게', 4], ['따뜻한', 3], ['마음을', 3], ['오늘도', 3], ['웃음', 2]]) {
  test(`${text} can be manually split into ${count} independently sized glyphs`, () => {
    const chars = splitCharacters(text);
    const cuts = [11, 41, 78].slice(0, count - 1);
    const ranges = splitRanges(100, cuts, chars.length);
    assert.equal(ranges.length, count);
    assert.equal(ranges[0].end, 11);
    assert.equal(ranges.at(-1).end, 100);
    assert.deepEqual(ranges.map((range, i) => chars[i]), Array.from(text));
  });
}
test('requires all distinct ordered boundaries and Hangul labels', () => {
  assert.throws(() => splitRanges(100, [50], 3));
  assert.throws(() => splitRanges(100, [60, 40], 3));
  assert.throws(() => splitRanges(100, [50, 50], 3));
  assert.throws(() => splitCharacters('가1'));
});
