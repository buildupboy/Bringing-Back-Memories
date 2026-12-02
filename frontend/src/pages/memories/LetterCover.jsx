import { useRef } from 'react';
import AlbumCoverEditor from '../album/AlbumCoverEditor.jsx';
import { CoverSurface } from '../album/AlbumCover.jsx';
import { defaultCoverCrop, sanitizeCoverField } from '../album/albumCover.js';
import { readFile } from './draft.js';

const photoOf = book => book.cover?.data ? { id: 'cover', url: book.cover.data, name: book.cover.name || '표지 사진' } : null;
const valueOf = book => ({ ...book.coverLayout, title: book.title || '', photoId: book.cover?.data ? 'cover' : null });
const renderPhoto = photo => <img src={photo.url} alt={photo.name} />;

export default function LetterCover({ book }) {
  const photo = photoOf(book);
  return <div className="memory__letter-cover"><CoverSurface value={valueOf(book)} photo={photo} renderPhoto={renderPhoto} fallbackTitle="우리 가족의 편지들" showEmpty={false} />{(book.subtitle ?? book.note) && <p>{book.subtitle ?? book.note}</p>}</div>;
}

export function LetterCoverEditor({ book, setBook, onError }) {
  const input = useRef(null);
  const photo = photoOf(book);
  const change = (field, value) => {
    if (field === 'title') return setBook(current => ({ ...current, title: String(value).slice(0, 60), coverLayout: current.coverLayout || {} }));
    if (field === 'photoId') return;
    const next = sanitizeCoverField(field, value);
    if (next == null) return;
    setBook(current => ({ ...current, coverLayout: { ...current.coverLayout, [field]: next } }));
  };
  const actions = <div className="album-stage__actions"><input ref={input} type="file" accept="image/*" hidden onChange={async event => {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    try { const cover = await readFile(file); setBook(current => ({ ...current, cover, coverLayout: { ...current.coverLayout, crop: defaultCoverCrop } })); }
    catch { onError('표지 이미지를 읽지 못했어요.'); }
  }} /><button type="button" className="memory__secondary" onClick={() => input.current?.click()}>기기에서 사진 추가</button>{photo && <button type="button" className="memory__secondary" onClick={() => setBook(current => ({ ...current, cover: null, coverLayout: current.coverLayout || {} }))}>표지 사진 빼기</button>}</div>;
  return <AlbumCoverEditor value={valueOf(book)} photos={photo ? [photo] : []} onChange={change} renderPhoto={renderPhoto} photoActions={actions} titleLabel="서간집 제목" fallbackTitle="우리 가족의 편지들" showEmpty={false} />;
}
