import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateCuts } from '../handwritingOcrRegions.js';

test('suggests ink valleys for a word without claiming confirmation', () => {
  const width = 40, height = 8;
  const pixels = new Uint8ClampedArray(width * height * 4).fill(255);
  for (const [start, end] of [[1, 7], [10, 17], [21, 28], [32, 39]]) {
    for (let x = start; x < end; x++) for (let y = 1; y < 7; y++) {
      const i = (y * width + x) * 4; pixels[i] = pixels[i + 1] = pixels[i + 2] = 0;
    }
  }
  const cuts = estimateCuts(pixels, width, height, 4);
  assert.equal(cuts.length, 5);
  assert.ok(cuts[1] >= 7 && cuts[1] <= 10);
  assert.ok(cuts[2] >= 17 && cuts[2] <= 21);
  assert.ok(cuts[3] >= 28 && cuts[3] <= 32);
});

test('rejects empty or too narrow images', () => {
  assert.equal(estimateCuts(new Uint8ClampedArray(40 * 8 * 4).fill(255), 40, 8, 4), null);
  assert.equal(estimateCuts(new Uint8ClampedArray(8 * 8 * 4), 8, 8, 4), null);
});
