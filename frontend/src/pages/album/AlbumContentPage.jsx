import { useNavigate } from 'react-router-dom';
import { AlbumButton, AlbumPage } from './AlbumUI.jsx';
import { albumDraft, getSelectedPhotos, useAlbumDraft } from './albumDraft.js';
import { NoAlbumPhotos } from './AlbumStage3UI.jsx';
import { SubtleButton } from './AlbumStage2UI.jsx';

export default function AlbumContentPage() {
  const navigate = useNavigate();
  const draft = useAlbumDraft();
  const selected = getSelectedPhotos(draft);
  if (!selected.length) return <NoAlbumPhotos />;
  const qrCount = selected.filter((photo) => draft.qrLinks[photo.id] && draft.recordings.some((recording) => recording.id === draft.qrLinks[photo.id])).length;
  const arCount = selected.filter((photo) => draft.arStatus[photo.id] === 'demo-linked' && draft.arVideos[photo.id]).length;

  return (
    <AlbumPage title="추억을 더 생생하게 남겨볼까요?" intro="목소리 QR과 살아있는 사진첩을 원하는 만큼 각각 추가할 수 있어요." onBack={() => navigate('/album/voice')} footer={<AlbumButton onClick={() => { albumDraft.finishContent(); navigate('/album/restore'); }}>사진 복원 단계로 계속</AlbumButton>}>
      <div className="album-story__feature album-stage__card"><span className="album-story__feature-icon" aria-hidden="true">♫</span><div><h2>목소리 QR</h2><p>녹음한 목소리를 사진과 연결해, 완성된 앨범에서 들을 수 있도록 준비해요.</p><strong>{qrCount}장에 데모 연결</strong></div><SubtleButton onClick={() => navigate('/album/qr')}>추가·수정</SubtleButton></div>
      <div className="album-story__feature album-stage__card"><span className="album-story__feature-icon" aria-hidden="true">▣</span><div><h2>AR 살아있는 사진첩</h2><p>인쇄 사진을 카메라로 비추면 실제 인물 영상이 사진 위에서 움직이도록 준비하는 기능이에요.</p><strong>{arCount}장에 데모 연결</strong></div><SubtleButton onClick={() => navigate('/album/ar')}>추가·수정</SubtleButton></div>
      <SubtleButton onClick={() => navigate(`/album/voice?photo=${encodeURIComponent(selected[0].id)}`)}>목소리 더 녹음하기</SubtleButton>
      {!qrCount && !arCount && <SubtleButton onClick={() => { albumDraft.skipContent(); navigate('/album/restore'); }}>두 기능 모두 건너뛰기</SubtleButton>}
      <p className="album-flow__note">두 기능은 함께 사용할 수 있고 모두 건너뛸 수도 있어요. 실제 QR 재생 주소와 AR 처리는 아직 제공되지 않습니다.</p>
      {draft.contentComplete && <div className="album-flow__notice" role="status">{draft.contentSkipped ? '이번 콘텐츠 추가를 건너뛰었어요.' : '콘텐츠 선택을 마쳤어요.'} 사진 복원 단계로 계속할 수 있어요.</div>}
    </AlbumPage>
  );
}
