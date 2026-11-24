// 로그인한 사용자의 사진첩 작업을 서버(Supabase)에 저장한다.
// - 로그인하지 않았거나 서버에 닿지 않으면 조용히 건너뛴다. 화면 작업은 항상 이 기기에 먼저 저장된다.
// - 한 번에 하나만 실행하고, 이미 올린 파일(serverId 가 있는 것)은 다시 올리지 않는다.
// - 체험용 예시 사진(파일 없음)은 올리지 않는다.
import { createAlbum, deleteAlbumPhoto, requestAlbumRestore, updateAlbumPhoto, uploadAlbumPhoto, uploadPhotoMedia } from '../../api/photo.api.js';
import { supabase } from '../../lib/supabase.js';
import { albumDraft } from './albumDraft.js';

let running = null;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

async function isLoggedIn() {
  if (!supabase) return false;
  const { data } = await supabase.auth.getSession();
  return Boolean(data.session);
}

function getState() {
  // 최신 상태를 읽기 위해 구독 없이 한 번만 스냅샷을 가져온다.
  return albumDraft.snapshot();
}

async function run() {
  if (!(await isLoggedIn())) return { skipped: 'login' };
  let draft = getState();
  if (!draft.photos.some((photo) => photo.file) && !draft.pendingServerDeletes.length) return { skipped: 'empty' };

  let projectId = draft.serverProjectId;
  if (!projectId) {
    const created = await createAlbum({
      title: draft.albumDesign.cover.title,
      albumType: draft.mode === 'recurring' ? 'recurring' : 'once',
      restoreScope: draft.restoration.targetIds.length ? 'basic' : 'none',
    });
    projectId = created.project.id;
    albumDraft.setServerProjectId(projectId);
  }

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
  for (const photo of draft.photos.filter((item) => item.file && !item.serverId)) {
    try {
      const { photo: saved } = await uploadAlbumPhoto(projectId, photo.file, { width: photo.width, height: photo.height });
      albumDraft.markPhotoSynced(photo.id, saved.id);
    } catch { failed.push(photo.name); }
  }

  draft = getState();
  for (const photo of draft.photos.filter((item) => item.serverId)) {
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

  // 복원 요청(대상 사진·옵션)이 바뀌었을 때만 서버에 다시 알린다.
  draft = getState();
  const targets = draft.restoration.targetIds
    .map((photoId) => draft.photos.find((item) => item.id === photoId)?.serverId)
    .filter(Boolean);
  const signature = JSON.stringify({ targets: [...targets].sort(), options: [...draft.restoration.options].sort() });
  if (targets.length && signature !== draft.serverRestoreSignature) {
    try {
      await requestAlbumRestore(projectId, { photoIds: targets, options: draft.restoration.options });
      albumDraft.markRestoreSynced(signature);
    } catch { failed.push('복원 요청'); }
  }

  return { projectId, failed };
}

// 여러 곳에서 불러도 동시에 한 번만 실행된다.
export function syncAlbum() {
  if (!running) running = run().catch(() => ({ failed: ['서버'] })).finally(() => { running = null; });
  return running;
}
