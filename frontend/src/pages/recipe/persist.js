// 레시피 작성 내용을 브라우저에 임시로 저장한다. (서버 DB 를 연결하기 전까지 쓰는 임시 방법)
//  - 값(구간·이름·설정 등)은 localStorage 에 JSON 으로
//  - 파일(영상·녹음·사진)은 용량이 커서 IndexedDB 에 따로 저장하고, JSON 에는 파일 id(blobId)만 적는다.
// 서버를 연결하면 이 파일의 load/save 만 API 호출로 바꾸면 된다.

const KEY = 'recipe-draft-v1';
const DB_NAME = 'recipe-draft';
const STORE = 'blobs';

let dbPromise = null;
function openDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

const run = (mode, fn) =>
  openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const out = fn(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(out?.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      }),
  );

export const newId = (prefix) => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export const putBlob = (id, blob) => run('readwrite', (s) => s.put(blob, id));
export const getBlob = (id) => run('readonly', (s) => s.get(id));
export const allBlobIds = () => run('readonly', (s) => s.getAllKeys());
export const deleteBlobs = (ids) =>
  ids.length ? run('readwrite', (s) => ids.forEach((id) => s.delete(id))) : Promise.resolve();

// scope: 통합 책처럼 내 레시피북과 따로 저장해야 할 때 쓰는 이름. 없으면 내 레시피북 초안이다.
const keyOf = (scope) => (scope ? `${KEY}:${scope}` : KEY);

export function loadDraft(scope = null) {
  try {
    return JSON.parse(localStorage.getItem(keyOf(scope)));
  } catch {
    return null; // 저장된 게 없거나 읽을 수 없음 (시크릿 모드 등)
  }
}

// 레시피를 지우고 새로고침하는 동안 예전 내용이 다시 저장되지 않게 막는다
let frozen = false;
export const freezeDraft = () => { frozen = true; };

export function saveDraft(data, scope = null) {
  if (frozen && !scope) return false;
  try {
    localStorage.setItem(keyOf(scope), JSON.stringify(data));
    return true;
  } catch {
    return false; // 용량 초과·저장 금지: 저장만 건너뛰고 앱은 계속 쓴다
  }
}

export async function clearDraft() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* 무시 */
  }
  try {
    await deleteBlobs(await allBlobIds());
  } catch {
    /* 무시 */
  }
}

// 저장 내용에서 쓰는 파일 id 를 모두 모은다 (쓰지 않는 파일을 지우는 데 쓴다)
export function collectBlobIds(d) {
  const ids = new Set();
  const add = (x) => x?.blobId && ids.add(x.blobId);
  (d.pickedVideos ?? []).forEach(add);
  add(d.voice);
  (d.voiceLib ?? []).forEach(add);
  Object.values(d.qrVoices ?? {}).forEach(add);
  (d.extraPhotos ?? []).forEach(add);
  (d.memoPhotos ?? []).forEach(add);
  return ids;
}
