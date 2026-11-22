import { getFinalPhotoVersion } from './albumRestoration.js';
import { PhotoImage } from './AlbumStage2UI.jsx';
import AlbumRestoreDemoArt from './AlbumRestoreDemoArt.jsx';

export function AlbumPhotoVisual({ photo, draft }) {
  if (!photo) return <span className="album-editor__missing">사진을 찾을 수 없어요</span>;
  const final = getFinalPhotoVersion(draft, photo.id);
  if (photo.source === 'demo' && photo.kind === 'restore') return <AlbumRestoreDemoArt version={final.version} />;
  if (final.version === 'restored' && final.asset?.url) return <img src={final.asset.url} alt={photo.name} />;
  return <PhotoImage key={photo.id} photo={photo} />;
}

export function getAlbumCaption(draft, photoId) {
  const info = draft.photoInfo[photoId] || {};
  const voiceCaption = draft.recordings.find((recording) => recording.photoId === photoId && draft.transcripts[recording.id]?.useAsCaption && draft.transcripts[recording.id]?.text);
  return voiceCaption ? draft.transcripts[voiceCaption.id].text : info.story || '';
}

export default function AlbumPageCanvas({ page, draft, selectedSlot, onSlotClick, previewCrop, compact = false }) {
  return (
    <div className={`album-editor__page is-${page.layout} is-${draft.albumDesign.size}${compact ? ' is-compact' : ''}`} aria-label={`내지 ${page.number}페이지`}>
      <div className="album-editor__page-inner">
        <div className="album-editor__page-slots">
          {page.slots.map((slot, index) => {
            const photo = draft.photos.find((item) => item.id === slot.photoId);
            const caption = slot.photoId ? getAlbumCaption(draft, slot.photoId) : '';
            const crop = selectedSlot === index && previewCrop ? previewCrop : slot.crop;
            const Slot = onSlotClick ? 'button' : 'div';
            return <Slot key={index} type={onSlotClick ? 'button' : undefined} className={`album-editor__slot${selectedSlot === index ? ' is-selected' : ''}${!slot.photoId ? ' is-empty' : ''}`} onClick={onSlotClick ? () => onSlotClick(index) : undefined} aria-label={onSlotClick ? `${index + 1}번 위치, ${photo?.name || '빈 공간'}` : undefined}>
              {slot.photoId ? <><div className="album-editor__slot-frame"><div className="album-editor__slot-image" style={{ transform: `scale(${crop?.scale || 1})`, transformOrigin: `${crop?.x ?? 50}% ${crop?.y ?? 50}%` }}><AlbumPhotoVisual photo={photo} draft={draft} /></div></div><span className="album-editor__slot-caption"><strong>{draft.photoInfo[slot.photoId]?.title || photo?.name || '사진'}</strong>{!compact && caption && <small>{caption}</small>}</span></> : <span className="album-editor__empty-label">빈 공간</span>}
            </Slot>;
          })}
        </div>
        <span className="album-editor__page-number">{page.number}</span>
      </div>
    </div>
  );
}
