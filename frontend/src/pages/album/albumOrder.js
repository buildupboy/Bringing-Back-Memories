import { getSelectedPhotos } from './albumDraft.js';
import { ALBUM_SIZES, getAlbumPaper } from './albumLayout.js';
import { isRestorationRequested } from './albumRestoration.js';
import { coverFontLabel, coverStyleLabel } from './albumCover.js';
export { emptyAlbumApplication, validateAlbumApplication } from './albumApplication.js';


export function getAlbumOrderSummary(draft) {
  const photos = getSelectedPhotos(draft);
  const ids = new Set(photos.map((photo) => photo.id));
  const recordingIds = new Set(draft.recordings.map((recording) => recording.id));
  const voiceCount = Object.entries(draft.qrLinks).filter(([photoId, recordingId]) => ids.has(photoId) && recordingIds.has(recordingId)).length;
  const videoQrCount = draft.videoQrPhotoIds.filter((id) => ids.has(id) && draft.videoQrVideos[id] && draft.videoQrStatus[id] === 'linked').length;
  const restoreRequestCount = photos.filter((photo) => isRestorationRequested(draft, photo.id)).length;
  const expertRestoreCount = draft.restoration.expert ? restoreRequestCount : 0;
  const design = draft.albumDesign;
  return {
    title: design.cover.title.trim(),
    mode: draft.mode === 'recurring' ? '차곡차곡 만드는 앨범' : draft.mode === 'once' ? '한 번에 만드는 앨범' : '미선택',
    size: ALBUM_SIZES.find((item) => item.id === design.size)?.label || '미선택',
    pageCount: design.pageCount,
    paper: getAlbumPaper(design.paper).label,
    photoCount: photos.length,
    coverStyle: `${coverStyleLabel(design.cover.style)} · ${coverFontLabel(design.cover.font)}`,
    coverPhoto: photos.find((photo) => photo.id === design.cover.photoId) || null,
    mailRequest: Number(draft.mailRequest.quantity) > 0 ? `${draft.mailRequest.quantity}장 접수 정보 입력 · 디지털 사진 미등록` : '접수 정보 없음',
    restoreRequestCount,
    expertRestoreCount,
    restoreRetryCount: draft.restoration.retryCount || 0,
    voiceCount,
    videoQrCount,
  };
}

