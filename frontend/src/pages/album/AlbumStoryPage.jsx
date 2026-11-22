import { useNavigate } from 'react-router-dom';
import { AlbumButton, AlbumPage } from './AlbumUI.jsx';
import { albumDraft } from './albumDraft.js';
import { AlbumPhotoFocus, NoAlbumPhotos, useAlbumPhoto } from './AlbumStage3UI.jsx';

export default function AlbumStoryPage() {
  const navigate = useNavigate();
  const { draft, photos, photo, index, selectPhoto } = useAlbumPhoto();
  if (!photo) return <NoAlbumPhotos />;
  const info = draft.photoInfo[photo.id] || {};
  const update = (field, value) => albumDraft.setPhotoInfo(photo.id, field, value);
  const continueFlow = () => index < photos.length - 1 ? selectPhoto(photos[index + 1].id) : navigate(`/album/questions?photo=${encodeURIComponent(photos[0].id)}`);

  return (
    <AlbumPage title="사진 속 이야기 남기기" intro="기억나는 만큼만 적어 주세요. 날짜와 설명은 비워 두어도 괜찮아요." onBack={() => navigate('/album/photos')} footer={<AlbumButton onClick={continueFlow}>저장 및 계속하기</AlbumButton>}>
      <AlbumPhotoFocus photo={photo} index={index} total={photos.length} onPrevious={() => selectPhoto(photos[index - 1].id)} onNext={() => selectPhoto(photos[index + 1].id)} />
      <div className="album-stage__form">
        <label className="album-stage__field">사진 제목<input maxLength="80" value={info.title || ''} onChange={(event) => update('title', event.target.value)} placeholder="예: 우리 가족의 여름 여행" /></label>
        <label className="album-stage__field">촬영 날짜 (선택)<input type="date" value={info.date || ''} onChange={(event) => update('date', event.target.value)} /></label>
        <label className="album-stage__field">촬영 장소<input maxLength="100" value={info.place || ''} onChange={(event) => update('place', event.target.value)} placeholder="예: 부산 해운대" /></label>
        <label className="album-stage__field">사진 속 인물<input maxLength="120" value={info.people || ''} onChange={(event) => update('people', event.target.value)} placeholder="예: 엄마, 아빠, 나" /></label>
        <label className="album-stage__field">추억 설명<textarea maxLength="2000" value={info.story || ''} onChange={(event) => update('story', event.target.value)} placeholder="이 사진에 담긴 이야기를 자유롭게 적어 주세요" /></label>
      </div>
      <p className="album-flow__note">내용은 사진마다 따로 저장되며 현재 브라우저에서만 유지돼요.</p>
    </AlbumPage>
  );
}
