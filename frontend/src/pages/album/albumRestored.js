// AI 복원본의 임시 열람 주소를 들고 있는 저장소. 앨범 페이지 · 표지가 원본 대신 복원본을 보여 줄 때 쓴다.
// 주소는 서버가 1시간짜리 서명 주소로 주기 때문에 저장해 두지 않고, 오래되면 서버에서 다시 받는다.
import { useEffect, useSyncExternalStore } from 'react';
import { fetchAlbumRestore } from '../../api/photo.api.js';

const STALE_MS = 30 * 60 * 1000;
let urls = {}; // 서버 사진 id → 복원본 주소
let loadedFor = null;
let loadedAt = 0;
let loading = null;
const listeners = new Set();
const subscribe = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };
const getSnapshot = () => urls;

export const getRestoredUrl = (serverId) => urls[serverId] || null;

// 서버가 돌려준 복원 상태({ items })를 저장소에 반영한다. 복원 화면이 새로 받은 결과도 여기로 넣는다.
export function applyRestoreState(projectId, state) {
  urls = Object.fromEntries((state?.items ?? []).filter((item) => item.restoredUrl).map((item) => [item.photoId, item.restoredUrl]));
  loadedFor = projectId;
  loadedAt = Date.now();
  listeners.forEach((listener) => listener());
}

export function loadRestoredPhotos(projectId) {
  if (!projectId) return Promise.resolve();
  if (loadedFor === projectId && Date.now() - loadedAt < STALE_MS) return Promise.resolve();
  if (!loading) {
    loading = fetchAlbumRestore(projectId).then((state) => applyRestoreState(projectId, state)).catch(() => {}).finally(() => { loading = null; });
  }
  return loading;
}

// 복원본을 쓸 수 있는 화면에서 부른다. 주소가 없거나 오래됐으면 가져오고, 바뀌면 화면을 다시 그린다.
export function useRestoredPhotos(projectId, enabled) {
  useEffect(() => { if (enabled) loadRestoredPhotos(projectId); }, [projectId, enabled]);
  return useSyncExternalStore(subscribe, getSnapshot);
}
