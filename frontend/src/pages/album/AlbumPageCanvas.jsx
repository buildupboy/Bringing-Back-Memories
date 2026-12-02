import { getFinalPhotoVersion } from './albumRestoration.js';
import { useRestoredPhotos } from './albumRestored.js';
import { PhotoImage } from './AlbumStage2UI.jsx';
import { useSlotGestures } from './albumGestures.js';
import { getSlotQuality } from './albumQuality.js';
import { getAlbumPaper } from './albumLayout.js';
import { TEX } from '../recipe/materials.js';

const PAGE_TEXTURES = { matte: TEX.fine, textured: TEX.fiber };

export function AlbumPhotoVisual({ photo, draft }) {
  useRestoredPhotos(draft.serverProjectId, draft.restoration.targetIds.length > 0); // 복원본 주소가 도착하면 다시 그린다.
  if (!photo) return <span className="album-editor__missing">사진을 찾을 수 없어요</span>;
  const final = getFinalPhotoVersion(draft, photo.id);
  if (final.version === 'restored' && final.asset?.url) return <img src={final.asset.url} alt={photo.name} />;
  return <PhotoImage key={photo.id} photo={photo} />;
}

export function getAlbumCaption(draft, photoId) {
  const info = draft.photoInfo[photoId] || {};
  const voiceCaption = draft.recordings.find((recording) => recording.photoId === photoId && draft.transcripts[recording.id]?.useAsCaption && draft.transcripts[recording.id]?.text);
  return voiceCaption ? draft.transcripts[voiceCaption.id].text : info.title || '';
}

// 칸 안에서 사진이 보이는 방식. 확대·위치(x, y)와 맞춤(꽉 채우기/전체 보이기)을 CSS 값으로 바꾼다.
export function cropStyle(crop) {
  const x = crop?.x ?? 50;
  const y = crop?.y ?? 50;
  return { transform: `scale(${crop?.scale || 1})`, transformOrigin: `${x}% ${y}%`, '--fit': crop?.fit === 'contain' ? 'contain' : 'cover', '--pos': `${x}% ${y}%` };
}

// onSlotSwap 을 넘기면 사진을 끌어 다른 칸(빈 칸 포함)과 교환·이동할 수 있다. (편집 화면에서만 사용)
export default function AlbumPageCanvas({ page, draft, selectedSlot, onSlotClick, previewCrop, compact = false, onSlotSwap, markSlot = null, dropSlot = null, showQuality = false }) {
  const gesturesOn = Boolean(onSlotSwap);
  const { bind, drag } = useSlotGestures({ enabled: gesturesOn, onSlotSwap });
  const dragPhoto = drag ? draft.photos.find((item) => item.id === page.slots[drag.from]?.photoId) : null;
  const paper = getAlbumPaper(draft.albumDesign.paper);
  return (
    <div className={`album-editor__page is-${page.layout} is-${draft.albumDesign.size}${compact ? ' is-compact' : ''}`} data-paper={paper.id} style={{ '--album-page-texture': PAGE_TEXTURES[paper.id] }} aria-label={`내지 ${page.number}페이지 · ${paper.label}`}>
      <div className="album-editor__page-inner">
        <div className="album-editor__page-slots">
          {page.slots.map((slot, index) => {
            const photo = draft.photos.find((item) => item.id === slot.photoId);
            const caption = slot.photoId ? getAlbumCaption(draft, slot.photoId) : '';
            const crop = selectedSlot === index && previewCrop ? previewCrop : slot.crop;
            const Slot = onSlotClick ? 'button' : 'div';
            return <Slot key={index} type={onSlotClick ? 'button' : undefined} className={`album-editor__slot${selectedSlot === index ? ' is-selected' : ''}${!slot.photoId ? ' is-empty' : ''}${gesturesOn && slot.photoId ? ' is-gesture' : ''}${markSlot === index ? ' is-source' : ''}${dropSlot === index ? ' is-drop-target' : ''}${drag?.from === index ? ' is-dragging' : ''}${drag?.over === index ? ' is-drop-target' : ''}`} {...bind(index, Boolean(slot.photoId))} onClick={onSlotClick ? () => onSlotClick(index) : undefined} aria-label={onSlotClick ? `${index + 1}번 위치, ${photo?.name || '빈 공간'}` : undefined}>
              {slot.photoId ? <><div className="album-editor__slot-frame"><div className="album-editor__slot-image" style={cropStyle(crop)}><AlbumPhotoVisual photo={photo} draft={draft} /></div></div><span className="album-editor__slot-caption"><strong>{draft.photoInfo[slot.photoId]?.title || photo?.name || '사진'}</strong>{!compact && caption && <small>{caption}</small>}</span></> : <span className="album-editor__empty-label">빈 공간</span>}{markSlot === index && <span className="album-editor__source-badge">옮길 사진</span>}{showQuality && slot.photoId && getSlotQuality(photo, { layout: page.layout, size: draft.albumDesign.size, crop }).level === 'low' && <span className="album-editor__quality-badge" title="인쇄하면 흐리게 보일 수 있어요">⚠ 해상도 낮음</span>}
            </Slot>;
          })}
        </div>
        <span className="album-editor__page-number">{page.number}</span>
      </div>
      {drag && <div className="album-editor__ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true"><AlbumPhotoVisual photo={dragPhoto} draft={draft} /></div>}
    </div>
  );
}
