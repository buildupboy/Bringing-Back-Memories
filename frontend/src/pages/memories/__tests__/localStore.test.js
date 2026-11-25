import test from 'node:test';
import assert from 'node:assert/strict';

const data = new Map();
const legacy = new Map();
let failWrite = false;
const store = {
  get(key) { const request = {}; setImmediate(() => { request.result = data.get(key); request.onsuccess?.(); }); return request; },
  getAllKeys() { const request = {}; setImmediate(() => { request.result = [...data.keys()]; request.onsuccess?.(); }); return request; },
  put(value, key) { if (failWrite) { failWrite = false; setImmediate(() => this.transaction.onerror?.()); } else { setImmediate(() => { data.set(key, structuredClone(value)); this.transaction.oncomplete?.(); }); } },
  delete(key) { setImmediate(() => { data.delete(key); this.transaction.oncomplete?.(); }); },
};
const db = {
  objectStoreNames: { contains: () => true },
  transaction() { const tx = { objectStore() { return { ...store, transaction: tx }; } }; return tx; },
  close() {},
};
globalThis.indexedDB = { open() { const request = {}; setImmediate(() => { request.result = db; request.onsuccess?.(); }); return request; } };
globalThis.localStorage = {
  getItem:key => legacy.get(key) ?? null,
  setItem:(key,value) => legacy.set(key,String(value)),
  removeItem:key => legacy.delete(key),
  key:index => [...legacy.keys()][index] ?? null,
  get length() { return legacy.size; },
};
const {readRecord,writeRecord,deleteRecord,listRecords} = await import('../localStore.js');

test('기존 데이터는 새 저장소에 저장한 후 이전한다', async () => {
  legacy.set('draft-a',JSON.stringify({title:'기존 편지'}));
  assert.deepEqual(await readRecord('draft-a'),{title:'기존 편지'});
  assert.deepEqual(data.get('draft-a'),{title:'기존 편지'});
  assert.equal(legacy.has('draft-a'),false);
});
test('이전 저장 실패 시 기존 데이터는 지우지 않는다', async () => {
  legacy.set('draft-b',JSON.stringify({title:'보존'})); failWrite=true;
  await assert.rejects(readRecord('draft-b'));
  assert.equal(JSON.parse(legacy.get('draft-b')).title,'보존');
  assert.deepEqual(await readRecord('draft-b'),{title:'보존'});
});
test('같은 키에 여러 번 저장해도 입력 순서를 유지한다', async () => {
  await Promise.all([writeRecord('draft-c',{n:1}),writeRecord('draft-c',{n:2})]);
  assert.equal((await readRecord('draft-c')).n,2);
});
test('사본 목록에서 최신 포인터를 빼고 삭제된 항목은 다시 불러오지 않는다', async () => {
  legacy.set('re-local-book-old',JSON.stringify({book:{title:'과거'},createdAt:'2025-01-01'}));
  legacy.set('re-local-book-latest','old');
  await writeRecord('re-local-book-new',{book:{title:'새 책'},createdAt:'2026-01-01'});
  assert.deepEqual((await listRecords('re-local-book-')).map(x => x.key),['re-local-book-new','re-local-book-old']);
  await deleteRecord('re-local-book-old');
  assert.equal(await readRecord('re-local-book-old'),undefined);
});
