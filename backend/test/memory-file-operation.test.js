import test from 'node:test';
import assert from 'node:assert/strict';
import { referenceIds, trackFileOperation } from '../src/services/memory_file_operation.service.js';
import { safeFinishedAt } from '../src/repositories/memory_file_operation.repository.js';

const startedAt = '2026-12-08T05:43:54.515999Z';

test('journal precedes writes, deduplicates references and completes after success', async () => {
  const calls = [];
  const journal = {
    async begin(owner, kind, ids) { calls.push(['begin', owner, kind, ids]); return { data: { id: 'operation', started_at: startedAt } }; },
    async finish(id, status, start) { calls.push(['finish', id, status, start]); return { data: { id } }; },
  };
  assert.equal(await trackFileOperation('owner', 'upload', ['b', 'a', 'a'], async () => { calls.push(['write']); return 42; }, journal), 42);
  assert.deepEqual(calls, [['begin', 'owner', 'upload', ['a', 'b']], ['write'], ['finish', 'operation', 'succeeded', startedAt]]);
  assert.deepEqual(referenceIds({ nested: [{ __re_media_v1: 'a' }, { __re_media_v1: 'a' }] }), ['a']);
});

test('tracking failure prevents Storage mutation, and write failure retains its error', async () => {
  let writes = 0;
  await assert.rejects(trackFileOperation('owner', 'upload', ['a'], async () => { writes++; }, { begin: async () => ({ error: true }) }), { code: 'FILE_TRACKING_UNAVAILABLE' });
  assert.equal(writes, 0);
  const failure = new Error('write failed');
  let status;
  await assert.rejects(trackFileOperation('owner', 'backup', ['a'], async () => { throw failure; }, {
    begin: async () => ({ data: { id: 'op', started_at: startedAt } }),
    finish: async (id, value) => { status = value; throw new Error('journal offline'); },
  }), error => error === failure);
  assert.equal(status, 'failed');
});

test('unknown completion remains an error and never appears as successful protection release', async () => {
  await assert.rejects(trackFileOperation('owner', 'publication', [], async () => 1, {
    begin: async () => ({ data: { id: 'op', started_at: startedAt } }),
    finish: async () => ({ error: true }),
  }), { code: 'FILE_TRACKING_UNAVAILABLE' });
});

test('completion timestamp stays after database start even if server clock is behind', () => {
  assert.equal(safeFinishedAt(startedAt, 0), '2026-12-08T05:43:54.516Z');
  assert.throws(() => safeFinishedAt('invalid'));
});
