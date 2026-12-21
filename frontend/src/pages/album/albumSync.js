// 로그인한 사용자의 사진첩 작업을 서버(Supabase)에 저장한다.
// - 로그인하지 않았거나 서버에 닿지 않으면 조용히 건너뛴다. 화면 작업은 항상 이 기기에 먼저 저장된다.
// - 한 번에 하나만 실행하고, 이미 올린 파일(serverId 가 있는 것)은 다시 올리지 않는다.
// - 체험용 예시 사진(파일 없음)은 올리지 않는다. 단, AI 복원 대상으로 고른 예시 사진은 이미지를 불러와 올린다.
import { createAlbum, deleteAlbumPhoto, fetchAlbumContributors, fetchAlbum, removePhotoMedia, saveAlbumSpec, updateAlbumPhoto, uploadAlbumPhoto, uploadPhotoMedia } from '../../api/photo.api.js';
import { supabase } from '../../lib/supabase.js';
import { albumDraft } from './albumDraft.js';

let running = null;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// AI 복원 대상으로 고른 체험용 예시 사진: 파일이 없어도 이미지 주소에서 파일을 만들어 서버에 올린다.
const needsUpload = (draft, photo) => !photo.serverId && (photo.file || (photo.source === 'demo' && draft.restoration.targetIds.includes(photo.id)));

async function fileOf(photo) {
  if (photo.file) return photo.file;
  const response = await fetch(photo.url);
  if (!response.ok) throw new Error('demo photo');
  const blob = await response.blob();
  const name = decodeURIComponent(photo.url.split('/').pop() || 'demo.jpg');
  return new File([blob], name, { type: blob.type.startsWith('image/') ? blob.type : 'image/jpeg' });
}

async function isLoggedIn() {
  if (!supabase) return false;
  const { data } = await supabase.auth.getSession();
  return Boolean(data.session);
}

function getState() {
  // 최신 상태를 읽기 위해 구독 없이 한 번만 스냅샷을 가져온다.
  return albumDraft.snapshot();
}

// 서버에 내 사진첩이 아직 없으면 만들고 id 를 돌려준다. 로그인하지 않았으면 null.
export async function ensureServerAlbum() {
  if (!(await isLoggedIn())) return null;
  let draft = getState();
  if (draft.serverProjectId) {
    // 저장해 둔 서버 사진첩이 내 계정에 아직 있는지 가볍게 확인한다. 없으면(다른 계정 · 삭제) 연결을 끊고 새로 만든다.
    try { await fetchAlbumContributors(draft.serverProjectId); return draft.serverProjectId; }
    catch (error) {
      if (error.status !== 404) return draft.serverProjectId;
      albumDraft.detachFromServer();
      draft = getState();
    }
  }
  const created = await createAlbum({
    title: draft.albumDesign.cover.title,
    albumType: draft.mode === 'recurring' ? 'recurring' : 'once',
    restoreScope: draft.restoration.targetIds.length ? 'basic' : 'none',
  });
  albumDraft.setServerProjectId(created.project.id);
  return created.project.id;
}

// 가족이 초대 주소로 올린 사진을 내 사진 목록에 가져온다. 이미 가져온 사진은 건너뛴다. 가져온 장수를 돌려준다.
export async function importFamilyPhotos() {
  const projectId = getState().serverProjectId;
  if (!projectId || !(await isLoggedIn())) return 0;
  const { photos } = await fetchAlbum(projectId);
  const known = new Set(getState().photos.map((photo) => photo.serverId).filter(Boolean));
  const fresh = photos.filter((photo) => photo.source_method === 'shared' && !known.has(photo.id));
  const loaded = [];
  for (const photo of fresh) {
    try {
      const response = await fetch(photo.url);
      if (!response.ok) continue;
      const blob = await response.blob();
      loaded.push({
        serverId: photo.id, name: photo.title || photo.file_name, participant: photo.contributor_name || '가족', duplicateKey: photo.sha256 ? `sha256:${photo.sha256}` : `server:${photo.id}`,
        file: new File([blob], photo.file_name, { type: photo.mime_type }), width: photo.width || undefined, height: photo.height || undefined,
      });
    } catch { /* 한 장을 못 가져와도 나머지는 계속 가져온다. */ }
  }
  albumDraft.addServerPhotos(loaded);
  return loaded.length;
}

// 사진 · 녹음 · 동영상을 올리자마자 서버(= 공동 보관함)에 저장할 것이 남아 있는지
const willHaveServerId = (draft, photoId) => draft.photos.some((photo) => photo.id === photoId && (photo.serverId || needsUpload(draft, photo)));
function hasPendingUploads(draft) {
  return draft.pendingServerDeletes.length > 0
    || draft.photos.some((photo) => needsUpload(draft, photo))
    || draft.recordings.some((item) => !item.serverId && willHaveServerId(draft, item.photoId))
    || Object.entries(draft.videoQrVideos).some(([photoId, item]) => !item.serverId && willHaveServerId(draft, photoId));
}

// full: false 면 새 파일 올리기 · 지우기만 한다 (사진 정보 · 앨범 구성 저장은 건너뛴다)
async function run({ full = true } = {}) {
  if (!(await isLoggedIn())) return { skipped: 'login' };
  let draft = getState();
  if (full && !draft.photos.some((photo) => photo.file || needsUpload(draft, photo)) && !draft.pendingServerDeletes.length) return { skipped: 'empty' };
  if (!full && !hasPendingUploads(draft)) return { skipped: 'empty' };

  const projectId = await ensureServerAlbum();

  const failed = [];

  // 화면에서 제거한 사진은 서버에서도 지운다.
  draft = getState();
  const deleted = [];
  for (const serverId of draft.pendingServerDeletes) {
    try { await deleteAlbumPhoto(serverId); deleted.push(serverId); }
    catch (error) { if (error.status === 404) deleted.push(serverId); else failed.push('삭제한 사진'); }
  }
  if (deleted.length) albumDraft.clearServerDeletes(deleted);

  draft = getState();
  for (const photo of draft.photos.filter((item) => needsUpload(draft, item))) {
    try {
      const { photo: saved } = await uploadAlbumPhoto(projectId, await fileOf(photo), { width: photo.width, height: photo.height });
      albumDraft.markPhotoSynced(photo.id, saved.id);
    } catch { failed.push(photo.name); }
  }

  draft = getState();
  for (const photo of full ? draft.photos.filter((item) => item.serverId) : []) {
    const info = draft.photoInfo[photo.id] || {};
    const status = draft.excludedIds.includes(photo.id) ? 'excluded' : draft.selectedIds.includes(photo.id) ? 'included' : 'collected';
    try {
      await updateAlbumPhoto(photo.serverId, {
        title: info.title || '', place: info.place || '', people: info.people || '',
        takenOn: DATE.test(info.date || '') ? info.date : '', selectionStatus: status,
      });
    } catch { failed.push(`${photo.name} 정보`); }
  }

  draft = getState();
  for (const recording of draft.recordings.filter((item) => !item.serverId)) {
    const photo = draft.photos.find((item) => item.id === recording.photoId);
    if (!photo?.serverId) continue;
    try {
      const { media } = await uploadPhotoMedia(photo.serverId, 'voice', recording.blob, { duration: recording.duration, questionKey: recording.questionId });
      albumDraft.markRecordingSynced(recording.id, media.id);
    } catch { failed.push('녹음'); }
  }

  draft = getState();
  for (const [photoId, video] of Object.entries(draft.videoQrVideos).filter(([, item]) => !item.serverId)) {
    const photo = draft.photos.find((item) => item.id === photoId);
    if (!photo?.serverId) continue;
    try {
      const { media } = await uploadPhotoMedia(photo.serverId, 'video', video.file, {});
      albumDraft.markVideoSynced(photoId, media.id);
    } catch { failed.push('동영상'); }
  }

  // AI 복원은 복원 화면(AlbumRestorePage)에서 직접 시작한다. 여기서는 복원 요청을 서버에 보내지 않는다.

  // 앨범 구성(쪽수·용지·크기)이 바뀌었을 때만 서버에 저장한다. 쪽수·용지 추가 요금을 서버가 이 값으로 계산한다.
  draft = getState();
  if (full && draft.albumDesign.coverComplete) {
    const spec = { pageCount: draft.albumDesign.pageCount, paper: draft.albumDesign.paper, size: draft.albumDesign.size, coverTitle: draft.albumDesign.cover.title };
    const specSignature = JSON.stringify(spec);
    if (specSignature !== draft.serverSpecSignature) {
      try { await saveAlbumSpec(projectId, spec); albumDraft.markSpecSynced(specSignature); }
      catch { failed.push('앨범 구성'); }
    }
  }

  return { projectId, failed };
}

// 여러 곳에서 불러도 동시에 한 번만 실행된다. 실행 중에 또 부르면 끝난 뒤 이어서 한 번 더 실행한다.
function queue(options) {
  const next = (running ?? Promise.resolve()).catch(() => {}).then(() => run(options)).catch(() => ({ failed: ['서버'] }));
  const tracked = next.finally(() => { if (running === tracked) running = null; });
  running = tracked;
  return tracked;
}

export function syncAlbum() {
  return queue({ full: true });
}

// ── 올리자마자 저장 ─────────────────────────────────────────────
// 사진첩에 사진 · 녹음 · 동영상을 올리면 곧바로 서버에 저장한다 → 공동 보관함에도 바로 보인다.
// 화면에서 지운 녹음 · 동영상은 서버에서도 지운다 (지운 사진은 pendingServerDeletes 로 처리된다).
const AUTO_SYNC_DELAY_MS = 1500;
let watching = false;
let autoTimer = null;

const mediaServerIds = (draft) => new Set([
  ...draft.recordings.map((item) => item.serverId),
  ...Object.values(draft.videoQrVideos).map((item) => item.serverId),
].filter(Boolean));

export function startAlbumAutoSync() {
  if (watching) return;
  watching = true;
  let knownMedia = mediaServerIds(getState());
  let knownProject = getState().serverProjectId;
  albumDraft.subscribe(() => {
    const draft = getState();
    const current = mediaServerIds(draft);
    // 새로 시작 · 계정 바뀜 · 사진첩 연결 끊김이면 서버 녹음 · 동영상을 지우지 않는다 (보관함에 남기기를 골랐을 수 있다)
    const sameProject = draft.serverProjectId && draft.serverProjectId === knownProject;
    const removed = sameProject ? [...knownMedia].filter((id) => !current.has(id)) : [];
    knownMedia = current;
    knownProject = draft.serverProjectId;
    removed.forEach((id) => { removePhotoMedia(id).catch(() => {}); });
    if (!draft.ready || !hasPendingUploads(draft)) return;
    clearTimeout(autoTimer);
    autoTimer = setTimeout(() => { queue({ full: false }); }, AUTO_SYNC_DELAY_MS);
  });
  const draft = getState();
  if (draft.ready && hasPendingUploads(draft)) queue({ full: false });
}
