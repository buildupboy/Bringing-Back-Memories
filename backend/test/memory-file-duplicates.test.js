import test from 'node:test';
import assert from 'node:assert/strict';
import { isExistingObject } from '../src/services/memory_file.service.js';

test('recognizes storage duplicate codes without treating unrelated 400 errors as success', () => {
  assert.equal(isExistingObject({ status: 400, statusCode: '400', code: 'KeyAlreadyExists' }), true);
  assert.equal(isExistingObject({ status: 400, statusCode: 'KeyAlreadyExists' }), true);
  assert.equal(isExistingObject({ status: 409 }), true);
  assert.equal(isExistingObject({ status: 400, code: 'InvalidRequest' }), false);
  assert.equal(isExistingObject(null), false);
});
