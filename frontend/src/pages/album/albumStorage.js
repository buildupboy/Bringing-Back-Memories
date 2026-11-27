// 사진첩 작업 내용을 브라우저(IndexedDB)에 보관한다. 사진·녹음·영상 파일도 함께 저장한다.
// 화면용 object URL 은 새로고침하면 무효가 되므로 저장하지 않고, 불러올 때 다시 만든다.
const DB_NAME = 're-album';
const STORE = 'draft';
const KEY = 'current';

function openDb() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) { reject(new Error('indexedDB 없음')); return; }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run(mode, action) {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = action(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request?.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}

const withoutKey = (object, key) => { const { [key]: omitted, ...rest } = object; return rest; };

export function toStorable(state) {
  const { ready, pageHistory, ...rest } = state;
  return {
    ...rest,
    photos: state.photos.map((photo) => (photo.source === 'demo' ? photo : withoutKey(photo, 'url'))),
    recordings: state.recordings.map((item) => withoutKey(item, 'url')),
    videoQrVideos: Object.fromEntries(Object.entries(state.videoQrVideos).map(([id, video]) => [id, withoutKey(video, 'url')])),
  };
}

export function fromStorable(saved) {
  return {
    ...saved,
    photos: saved.photos.map((photo) => (photo.file ? { ...photo, url: URL.createObjectURL(photo.file) } : photo)),
    recordings: saved.recordings.map((item) => ({ ...item, url: URL.createObjectURL(item.blob) })),
    videoQrVideos: Object.fromEntries(Object.entries(saved.videoQrVideos).map(([id, video]) => [id, { ...video, url: URL.createObjectURL(video.file) }])),
  };
}

export async function loadSavedDraft() {
  try {
    const saved = await run('readonly', (store) => store.get(KEY));
    return saved ? fromStorable(saved) : null;
  } catch { return null; }
}

export async function saveDraft(state) {
  try { await run('readwrite', (store) => store.put(toStorable(state), KEY)); }
  catch { /* 저장 공간이 없거나 막힌 브라우저에서는 메모리로만 동작한다. */ }
}

export async function clearSavedDraft() {
  try { await run('readwrite', (store) => store.delete(KEY)); } catch { /* 무시 */ }
}
