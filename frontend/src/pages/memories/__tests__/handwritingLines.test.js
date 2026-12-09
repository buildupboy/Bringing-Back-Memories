import test from 'node:test';
import assert from 'node:assert/strict';
import { findInkColumns, findInkLines, findSyllableBoundaries } from '../handwritingLines.js';

function page(width, height, rows) {
  const pixels = new Uint8ClampedArray(width * height * 4).fill(255);
  for (const y of rows) for (let x = 1; x < width - 1; x++) { const i = (y * width + x) * 4; pixels[i] = pixels[i + 1] = pixels[i + 2] = 0; }
  return pixels;
}
test('finds separate lines while ignoring isolated noise', () => {
  const data = page(20, 40, [2, 8, 9, 10, 11, 22, 23, 24, 25]);
  assert.deepEqual(findInkLines(data, 20, 40), [{ start: 8, end: 12 }, { start: 22, end: 26 }]);
});
test('blank page returns no suggestions and invalid data is rejected', () => {
  assert.deepEqual(findInkLines(page(20, 40, []), 20, 40), []);
  assert.throws(() => findInkLines([], 20, 40));
});
test('groups nearby strokes while keeping separated candidates', () => {
  const width = 30, height = 10, pixels = new Uint8ClampedArray(width * height * 4).fill(255);
  for (const x of [2, 3, 5, 6, 20, 21]) for (let y = 2; y < 8; y++) { const i = (y * width + x) * 4; pixels[i] = pixels[i + 1] = pixels[i + 2] = 0; }
  assert.deepEqual(findInkColumns(pixels, width, height), [{ start: 2, end: 7 }, { start: 20, end: 22 }]);
});
test('uses ink-free gaps rather than equal widths and refuses touching ink', () => {
  const width = 35, height = 8, pixels = new Uint8ClampedArray(width * height * 4).fill(255);
  for (const [start, end] of [[1, 4], [6, 9], [14, 20], [25, 33]]) for (let x = start; x < end; x++) for (let y = 1; y < 7; y++) { const i = (y * width + x) * 4; pixels[i] = pixels[i + 1] = pixels[i + 2] = 0; }
  assert.deepEqual(findSyllableBoundaries(pixels, width, height, 3), [{ start: 1, end: 11 }, { start: 11, end: 22 }, { start: 22, end: 33 }]);
  const solid = page(20, 8, [1, 2, 3, 4, 5]);
  assert.equal(findSyllableBoundaries(solid, 20, 8, 2), null);
});
