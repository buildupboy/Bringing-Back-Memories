import { useRef } from 'react';
import { CoverSurface } from '../album/AlbumCover.jsx';
import AlbumCoverEditor from '../album/AlbumCoverEditor.jsx';
import { PhotoImage, SubtleButton } from '../album/AlbumStage2UI.jsx';
import { defaultCoverCrop, sanitizeCoverField } from '../album/albumCover.js';

export const RECIPE_BOOK_TITLE = '우리 가족 레시피북';

export function recipeCoverPhotoId(book, photos) {
  if (book.coverPhotoId !== undefined) return book.coverPhotoId;
  const usable = photos.filter((photo) => photo.cover !== false); // 이 책에 담은 레시피의 사진만 기본 표지 후보
  const finishedDish = usable.find(({ id }) => id.startsWith('frame-') && id.includes('-done-'));
  return finishedDish?.id ?? usable[0]?.id ?? null;
}

function coverValue(book, photos) {
  return {
    style: book.design === '단색 미니멀' ? 'minimal' : 'classic',
    font: book.design === '손글씨 제목' ? 'hand' : 'batang',
    ...book.coverLayout,
    title: book.title ?? '',
    photoId: recipeCoverPhotoId(book, photos),
  };
}

function coverPhotos(library) {
  return library.map(({ id, src, label, cover }) => ({ id, url: src, name: label, cover }));
}

const renderPhoto = (photo) => <PhotoImage key={photo.id} photo={photo} />;

// 책 크기(정사각형·A5·B5)에 맞춰 표지 모양(가로/세로 비율)도 바뀐다
const COVER_RATIO = { 정사각형: 1, A5: 148 / 210, B5: 182 / 257 };

export function RecipeBookCover({ book, library = [], compact = false }) {
  const photos = coverPhotos(library);
  const value = coverValue(book, photos);
  return (
    <div className="r-cover-size" style={{ '--cover-ratio': COVER_RATIO[book.size] ?? 0.75 }}>
      <CoverSurface value={value} photo={photos.find(({ id }) => id === value.photoId)} renderPhoto={renderPhoto}
        fallbackTitle={RECIPE_BOOK_TITLE} showEmpty={false} className={compact ? 'r-recipe-cover--compact' : ''} />
    </div>
  );
}

export function RecipeBookCoverEditor({ book, library, setCover, addPhoto }) {
  const input = useRef(null);
  const photos = coverPhotos(library);
  const value = coverValue(book, photos);
  const change = (field, next) => {
    if (field === 'title') {
      setCover((current) => ({ ...current, title: String(next).slice(0, 60) }));
      return;
    }
    if (field === 'photoId') {
      if (next === value.photoId) return;
      setCover((current) => ({ ...current, coverPhotoId: next, coverLayout: { ...current.coverLayout, crop: defaultCoverCrop } }));
      return;
    }
    const sanitized = sanitizeCoverField(field, next);
    if (sanitized == null) return;
    setCover((current) => ({ ...current, coverLayout: { ...current.coverLayout, [field]: sanitized } }));
  };

  const photoActions = (
    <div className="album-stage__actions">
      <input type="file" accept="image/*" hidden ref={input} onChange={(event) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        if (file) change('photoId', addPhoto(file, file.name));
      }} />
      <SubtleButton onClick={() => input.current?.click()}>기기에서 사진 추가</SubtleButton>
      {value.photoId && <SubtleButton onClick={() => change('photoId', null)}>표지 사진 빼기</SubtleButton>}
    </div>
  );

  return <AlbumCoverEditor value={value} photos={photos} onChange={change} renderPhoto={renderPhoto} photoActions={photoActions}
    titleLabel="책 제목" fallbackTitle={RECIPE_BOOK_TITLE} showEmpty={false} />;
}
