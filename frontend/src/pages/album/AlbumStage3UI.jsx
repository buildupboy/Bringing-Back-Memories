import { useSearchParams, useNavigate } from 'react-router-dom';
import { AlbumPage } from './AlbumUI.jsx';
import { getSelectedPhotos, useAlbumDraft } from './albumDraft.js';
import { PhotoImage, SubtleButton } from './AlbumStage2UI.jsx';
import './AlbumStage3.css';

export function useAlbumPhoto() {
  const draft = useAlbumDraft();
  const photos = getSelectedPhotos(draft);
  const [params, setParams] = useSearchParams();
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
    });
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
