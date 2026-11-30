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
    voiceCount,
    videoQrCount,
  };
}

// 상품 목록의 목업 시작가는 크기·페이지·옵션별 요금 정책이 아니므로 합산하지 않는다.
export function getAlbumEstimate(summary) {
  const items = [
    { key: 'base', label: '앨범 기본 제작비', detail: `${summary.size} · 내지 ${summary.pageCount}페이지 · ${summary.paper}`, amount: null, status: '신청 후 안내' },
    { key: 'pages', label: '페이지 추가 비용', detail: '페이지 수에 따라 달라져요', amount: null, status: '신청 후 안내' },
    { key: 'restore', label: 'AI 사진 복원 비용', detail: `복원 요청 ${summary.restoreRequestCount}장`, amount: null, status: summary.restoreRequestCount ? '별도 산정' : '미적용' },
    { key: 'manual', label: '수작업 추가 보정', detail: '전문가 검수 후 필요한 경우에만 별도 확인', amount: null, status: '필요시 확인' },
    { key: 'voice', label: '목소리 QR 비용', detail: `연결 ${summary.voiceCount}건`, amount: null, status: summary.voiceCount ? '별도 산정' : '미적용' },
    { key: 'video-qr', label: '동영상 QR 비용', detail: `연결 ${summary.videoQrCount}건`, amount: null, status: summary.videoQrCount ? '별도 산정' : '미적용' },
    { key: 'delivery', label: '배송비', detail: '배송지에 따라 달라져요', amount: null, status: '신청 후 안내' },
  ];
  const knownSubtotal = items.reduce((sum, item) => sum + (item.amount || 0), 0);
  const unknownItems = items.filter((item) => item.amount === null && item.status !== '미적용');
  return { items, knownSubtotal, unknownItems, total: unknownItems.length ? null : knownSubtotal };
}

