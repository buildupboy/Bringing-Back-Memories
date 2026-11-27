import { useSearchParams } from 'react-router-dom';
import { useNavigate } from './albumNavigate.js';
import { AlbumPage } from './AlbumUI.jsx';
import { getSelectedPhotos, useAlbumDraft } from './albumDraft.js';
import { PhotoImage, SubtleButton } from './AlbumStage2UI.jsx';
import './AlbumStage3.css';

// only: 사진 id 배열을 주면 그 사진들만 다룬다. (목소리 QR 을 달기로 고른 사진만 보여 줄 때)
export function useAlbumPhoto({ only } = {}) {
  const draft = useAlbumDraft();
  const [params, setParams] = useSearchParams();
  const allPhotos = getSelectedPhotos(draft);
  const photos = only ? allPhotos.filter((photo) => only.includes(photo.id)) : allPhotos;
  const requested = params.get('photo');
  const index = Math.max(0, photos.findIndex((photo) => photo.id === requested));
  const photo = photos[index] || null;
  function selectPhoto(id) {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      next.set('photo', id);
      next.delete('recording');
      next.delete('question');
      return next;
    }, { replace: true }); // 다음·이전 사진 이동은 뒤로 가기 기록에 쌓지 않는다.
  }
  return { draft, photos, photo, index, selectPhoto, params };
}

export function AlbumPhotoFocus({ photo, index, total, onPrevious, onNext }) {
  return (
    <div className="album-story__focus">
      <div className="album-story__image"><PhotoImage photo={photo} /></div>
      <div className="album-story__navigation">
        <button type="button" onClick={onPrevious} disabled={index === 0}>‹ 이전 사진</button>
        <span>{index + 1} / {total}</span>
        <button type="button" onClick={onNext} disabled={index === total - 1}>다음 사진 ›</button>
      </div>
      <p className="album-story__filename">{photo.name}</p>
    </div>
  );
}

export function NoAlbumPhotos() {
  const navigate = useNavigate();
  return <AlbumPage title="앨범에 담을 사진이 없어요" intro="사진을 먼저 선택해 주세요." onBack={() => navigate('/album/photos')}><SubtleButton onClick={() => navigate('/album/photos')}>앨범 사진 선택하기</SubtleButton></AlbumPage>;
}
