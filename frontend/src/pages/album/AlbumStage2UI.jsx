import { useState } from 'react';
import AlbumArt from './AlbumArt.jsx';
import { EmptyPhotoIcon } from './AlbumIcons.jsx';
import './AlbumStage2.css';

export function PhotoImage({ photo }) {
  const [failed, setFailed] = useState(false);
  if (!photo.url || failed) {
    return photo.source === 'demo'
      ? <AlbumArt kind={photo.kind} className="album-stage__image" />
      : <span className="album-stage__image-fallback">이미지를 표시할 수 없어요</span>;
  }
  return <img className="album-stage__image" src={photo.url} alt={photo.name} onError={() => setFailed(true)} />;
}

export function PhotoGrid({ photos, selectedIds, onToggle, onPreview, onRemove, excludedIds = [] }) {
  return (
    <div className="album-stage__grid">
      {photos.map((photo) => {
        const selected = selectedIds?.includes(photo.id);
        const excluded = excludedIds.includes(photo.id);
        return (
          <div key={photo.id} className={`album-stage__tile${selected ? ' is-selected' : ''}${excluded ? ' is-excluded' : ''}`}>
            <button type="button" className="album-stage__tile-main" onClick={() => onToggle ? onToggle(photo.id) : onPreview?.(photo)} aria-pressed={onToggle ? selected : undefined} aria-label={`${photo.name}${selected ? ', 선택됨' : ''}`}>
              <PhotoImage photo={photo} />
              {onToggle && <span className="album-stage__tile-check" aria-hidden="true">{selected ? '✓' : ''}</span>}
              {excluded && <span className="album-stage__tile-label">중복 제외</span>}
            </button>
            <div className="album-stage__tile-info"><span title={photo.name}>{photo.name}</span>{onRemove && <button type="button" onClick={() => onRemove(photo.id)} aria-label={`${photo.name} 제거`}>제거</button>}{onPreview && onToggle && <button type="button" onClick={() => onPreview(photo)} aria-label={`${photo.name} 크게 보기`}>보기</button>}</div>
          </div>
        );
      })}
    </div>
  );
}

export function PhotoViewer({ photo, onClose }) {
  if (!photo) return null;
  return (
    <div className="album-stage__viewer" role="dialog" aria-modal="true" aria-label="사진 미리보기" onClick={onClose}>
      <div className="album-stage__viewer-panel" onClick={(event) => event.stopPropagation()}>
        <button type="button" className="album-stage__viewer-close" onClick={onClose}>닫기</button>
        <PhotoImage photo={photo} />
        <p>{photo.name}</p>
      </div>
    </div>
  );
}

export function EmptyPhotos({ title = '아직 모은 사진이 없어요', description = '사진을 추가하면 이곳에서 확인할 수 있어요.' }) {
  return <div className="album-stage__empty"><span aria-hidden="true"><EmptyPhotoIcon /></span><strong>{title}</strong><p>{description}</p></div>;
}

export function SubtleButton({ children, ...props }) {
  return <button type="button" className="album-stage__subtle-button" {...props}>{children}</button>;
}
