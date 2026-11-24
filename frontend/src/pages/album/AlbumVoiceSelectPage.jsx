import { useState } from 'react';
import { useNavigate } from './albumNavigate.js';
import { AlbumButton, AlbumPage } from './AlbumUI.jsx';
import { albumDraft, getSelectedPhotos, useAlbumDraft } from './albumDraft.js';
import { NoAlbumPhotos } from './AlbumStage3UI.jsx';
import { PhotoGrid, PhotoViewer, SubtleButton } from './AlbumStage2UI.jsx';

// 목소리 QR 을 추가·수정할 사진을 먼저 고른다. (동영상 QR 선택 화면과 같은 방식) 고른 사진만 다음 '목소리로 추억 남기기' 화면에 나온다.
export default function AlbumVoiceSelectPage() {
  const navigate = useNavigate();
  const draft = useAlbumDraft();
  const photos = getSelectedPhotos(draft);
  const chosen = photos.filter((photo) => draft.voiceQrPhotoIds.includes(photo.id));
  const [previewPhoto, setPreviewPhoto] = useState(null);
  if (!photos.length) return <NoAlbumPhotos />;
  const toggle = (id) => albumDraft.setVoiceQrPhotoIds(draft.voiceQrPhotoIds.includes(id) ? draft.voiceQrPhotoIds.filter((item) => item !== id) : [...draft.voiceQrPhotoIds, id]);
  return (
    <AlbumPage title="목소리 QR 연결하기" intro="목소리를 남기고 싶은 사진을 골라 주세요. 고른 사진마다 질문을 보며 녹음할 수 있어요." onBack={() => navigate('/album/content')} footer={<AlbumButton disabled={!chosen.length} onClick={() => navigate(`/album/voice?photo=${encodeURIComponent(chosen[0].id)}`)}>선택한 {chosen.length}장 · 목소리 남기기</AlbumButton>}>
      <div className="album-stage__summary"><span>목소리 QR 연결 사진</span><strong>{chosen.length}장 선택</strong></div>
      <div className="album-stage__actions"><SubtleButton disabled={chosen.length === photos.length} onClick={() => albumDraft.setVoiceQrPhotoIds(photos.map((photo) => photo.id))}>전체 선택</SubtleButton><SubtleButton disabled={!chosen.length} onClick={() => albumDraft.setVoiceQrPhotoIds([])}>전체 해제</SubtleButton></div>
      <PhotoGrid photos={photos} selectedIds={chosen.map((photo) => photo.id)} onToggle={toggle} onPreview={setPreviewPhoto} />
      <p className="album-flow__note">이미 녹음한 사진을 고르면 녹음을 더 하거나 다시 연결할 수 있어요. 사진을 고르지 않으면 목소리 QR 없이 넘어가요.</p>
      
      <PhotoViewer photo={previewPhoto} onClose={() => setPreviewPhoto(null)} />
    </AlbumPage>
  );
}
