// 이 기기에만 저장한다. 서버 동기화 또는 영구 보관 기능이 아니다.
const DB_NAME = 're-local-memories';
const STORE = 'records';
let connection;
const queues = new Map();

function database() {
  if (!connection) connection = new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) return reject(new Error('이 브라우저에서 저장소를 사용할 수 없어요.'));
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE); };
    request.onsuccess = () => { const db = request.result; db.onversionchange = () => { db.close(); connection = null; }; resolve(db); };
    request.onerror = () => reject(request.error || new Error('저장소를 열 수 없어요.'));
    request.onblocked = () => reject(new Error('다른 탭을 닫고 다시 시도해 주세요.'));
  }).catch(error => { connection = null; throw error; });
  return connection;
}
function enqueue(key, operation) {
  const previous = queues.get(key) || Promise.resolve();
  const next = previous.catch(() => {}).then(operation);
  queues.set(key, next);
  next.finally(() => { if (queues.get(key) === next) queues.delete(key); }).catch(() => {});
  return next;
}
async function readIndexed(key) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, 'readonly');
    const request = transaction.objectStore(STORE).get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function writeIndexed(key, value) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, 'readwrite');
    transaction.objectStore(STORE).put(value, key);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error('저장이 중단되었어요.'));
  });
}
function legacyRead(key) {
  try { const value = localStorage.getItem(key); return value === null ? undefined : JSON.parse(value); }
  catch { return undefined; }
}
export function readRecord(key) {
  return enqueue(key, async () => {
    const current = await readIndexed(key);
    if (current !== undefined) return current;
    const legacy = legacyRead(key);
    if (legacy === undefined) return undefined;
    // 이전 데이터는 새 저장소의 트랜잭션이 성공했을 때만 제거한다.
    await writeIndexed(key, legacy);
    try { localStorage.removeItem(key); } catch { /* 이전본을 유지 */ }
    return legacy;
  });
}
export function writeRecord(key, value) { return enqueue(key, () => writeIndexed(key, value)); }
export function deleteRecord(key) {
  return enqueue(key, async () => {
    const db = await database();
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, 'readwrite');
      transaction.objectStore(STORE).delete(key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error || new Error('삭제가 중단되었어요.'));
    });
    try { localStorage.removeItem(key); } catch { throw new Error('이전 저장소의 사본을 삭제하지 못했어요.'); }
  });
}
export async function listRecords(prefix) {
  const db = await database();
  const keys = await new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, 'readonly');
    const request = transaction.objectStore(STORE).getAllKeys();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  const all = new Set(keys.filter(key => typeof key === 'string' && key.startsWith(prefix) && key !== prefix + 'latest'));
  try { for (let i = 0; i < localStorage.length; i++) { const key = localStorage.key(i); if (key?.startsWith(prefix) && key !== prefix + 'latest') all.add(key); } } catch { /* 이전 저장소 접근 불가 */ }
  const items = await Promise.all([...all].map(async key => ({ key, value: await readRecord(key) })));
  return items.filter(item => item.value).sort((a,b) => (b.value.createdAt || '').localeCompare(a.value.createdAt || ''));
}

