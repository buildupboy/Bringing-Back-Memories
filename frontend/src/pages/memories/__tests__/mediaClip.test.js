import test from 'node:test';
import assert from 'node:assert/strict';
import { validateClip } from '../mediaClip.js';

test('구간 재생을 사용하지 않으면 영상 길이 확인 없이 통과한다', () => {
  assert.equal(validateClip({ enabled: false }, null), '');
});

test('영상 길이 안의 유효한 구간을 허용한다', () => {
  assert.equal(validateClip({ enabled: true, start: '1.5', end: '10' }, 10), '');
  assert.equal(validateClip({ enabled: true, start: 0, end: 0.5 }, 0.5), '');
});

test('빠진 값과 영상 길이를 알 수 없는 경우 오류를 반환한다', () => {
  assert.notEqual(validateClip({ enabled: true, start: '', end: 4 }, 10), '');
  assert.notEqual(validateClip({ enabled: true, start: 0, end: 4 }, null), '');
});

test('역순, 음수, 영상 길이를 벗어난 구간을 거부한다', () => {
  for (const clip of [{start: 4, end: 4}, {start: 5, end: 4}, {start: -1, end: 2}, {start: 0, end: 11}]) {
    assert.notEqual(validateClip({enabled:true, ...clip}, 10), '');
  }
});
