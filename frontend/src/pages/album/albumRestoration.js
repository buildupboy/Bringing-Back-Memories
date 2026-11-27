export const RESTORE_OPTIONS = [
  { id: 'color', title: '밝기·색상 보정', description: '어두운 부분과 색감을 다듬고 노이즈를 줄이는 옵션' },
  { id: 'scratch', title: '스크래치·손상 보정', description: '작은 흠집과 손상된 부분을 정리하는 옵션' },
  { id: 'face', title: '얼굴 선명화', description: '흐릿한 인물 얼굴의 디테일을 개선하는 옵션' },
  { id: 'resolution', title: '화질·해상도 개선', description: '사진의 선명도와 해상도를 높이는 옵션' },
];

export function getAlbumPhotos(draft) {
  return getSelectedPhotos(draft);
}

export function getRestoreTargets(draft) {
  const ids = draft.restoration.targetIds;
  return getAlbumPhotos(draft).filter((photo) => ids.includes(photo.id));
}

export function isRestorationRequested(draft, photoId) {
  return draft.restoration.targetIds.includes(photoId);
}

export function getFinalPhotoVersion(draft, photoId) {
  return { version: 'original', asset: draft.photos.find((photo) => photo.id === photoId) || null };
}
import { getSelectedPhotos } from './albumDraft.js';

