import { useNavigate } from 'react-router-dom';
import { AlbumButton, AlbumPage } from './AlbumUI.jsx';
import { albumDraft, getSelectedPhotos, useAlbumDraft } from './albumDraft.js';
import { NoAlbumPhotos } from './AlbumStage3UI.jsx';
import { SubtleButton } from './AlbumStage2UI.jsx';
import { VideoQrIcon, VoiceQrIcon } from './AlbumIcons.jsx';

export default function AlbumContentPage() {
  const navigate = useNavigate();
  const draft = useAlbumDraft();
  const selected = getSelectedPhotos(draft);
  if (!selected.length) return <NoAlbumPhotos />;
  const qrCount = selected.filter((photo) => draft.qrLinks[photo.id] && draft.recordings.some((recording) => recording.id === draft.qrLinks[photo.id])).length;
  const videoQrCount = selected.filter((photo) => draft.videoQrStatus[photo.id] === 'linked' && draft.videoQrVideos[photo.id]).length;

  return (
    <AlbumPage title="추억을 더 생생하게 남겨볼까요?" intro="목소리 QR과 동영상 QR을 원하는 만큼 각각 추가할 수 있어요." onBack={() => navigate('/album/photos')} footer={<AlbumButton onClick={() => { albumDraft.finishContent(); navigate('/album/restore'); }}>두 기능 모두 건너뛰기</AlbumButton>}>
      <div className="album-story__feature album-stage__card"><span className="album-story__feature-icon" aria-hidden="true"><VoiceQrIcon /></span><div><h2>목소리 QR</h2><p>녹음한 목소리를 사진과 연결해, 완성된 앨범에서 들을 수 있도록 준비해요.</p><strong>{qrCount}장에 연결 (QR은 제작 시 추가 예정)</strong></div><SubtleButton onClick={() => navigate('/album/questions')}>추가·수정</SubtleButton></div>
      <div className="album-story__feature album-stage__card"><span className="album-story__feature-icon" aria-hidden="true"><VideoQrIcon /></span><div><h2>동영상 QR</h2><p>사진에 동영상을 연결해, 완성된 앨범에서 QR로 재생할 수 있도록 준비해요.</p><strong>{videoQrCount}장에 연결 (QR은 제작 시 추가 예정)</strong></div><SubtleButton onClick={() => navigate('/album/video-qr')}>추가·수정</SubtleButton></div>
      <p className="album-flow__note">두 기능은 함께 사용할 수 있고 모두 건너뛸 수도 있어요. 실제 스캔 가능한 QR 코드는 아직 생성되지 않습니다.</p>
      {draft.contentComplete && <div className="album-flow__notice" role="status">{draft.contentSkipped ? '이번 콘텐츠 추가를 건너뛰었어요.' : '콘텐츠 선택을 마쳤어요.'} 사진 복원 단계로 계속할 수 있어요.</div>}
    </AlbumPage>
  );
}
