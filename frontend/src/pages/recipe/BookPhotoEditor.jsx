import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import BottomSheet from '../../components/common/BottomSheet.jsx';
import { PageCropStage } from '../album/AlbumEditorControls.jsx';
import { AlbumButton } from '../album/AlbumFlowFrame.jsx';
import { SubtleButton } from '../album/AlbumStage2UI.jsx';
import { useTrayDrag } from '../album/albumGestures.js';
import { BOOK_PAGE_WIDTH } from './bookCanvasLayout.js';
import { DEFAULT_BOOK_PHOTO_CROP, getBookPhotoCapacity, getBookPhotoSlots } from './bookPhotoLayout.js';
import { pageHeight, SpreadView } from './BookSpread.jsx';

function PhotoCrop({ photo, savedCrop, defaultCrop, aspect, onSave }) {
  const [draft, setDraft] = useState(null);
  const crop = draft ?? savedCrop ?? defaultCrop;
  const commit = (next) => { onSave(next); setDraft(null); };

  return (
    <section className="album-stage__section">
      <h2>사진 보이는 부분 조정</h2>
      <div className="album-editor__fit-toggle" role="group" aria-label="사진 맞춤 방식">
        <button type="button" className={crop.fit === 'cover' ? 'is-selected' : ''} aria-pressed={crop.fit === 'cover'} onClick={() => commit({ ...crop, fit: 'cover' })}>꽉 채우기</button>
        <button type="button" className={crop.fit === 'contain' ? 'is-selected' : ''} aria-pressed={crop.fit === 'contain'} onClick={() => commit({ ...defaultCrop, fit: 'contain' })}>전체 보이기</button>
      </div>
      <div className="album-editor__crop-wrap">
        <PageCropStage crop={crop} aspect={aspect} onChange={setDraft} onCommit={commit}><img src={photo.src} alt={photo.label} draggable={false} /></PageCropStage>
      </div>
      <p className="album-editor__gesture-hint">끌어서 위치 이동 · 두 손가락 또는 마우스 휠로 확대·축소</p>
      <details className="album-editor__crop-details">
        <summary>슬라이더로 세부 조정</summary>
        <div className="album-editor__crop-controls">
          {[['scale', '확대', 1, 2, 0.05], ['x', '가로 위치', 0, 100, 1], ['y', '세로 위치', 0, 100, 1]].map(([key, label, min, max, step]) => (
            <label key={key}>{label} <strong>{Math.round(crop[key] * (key === 'scale' ? 100 : 1))}%</strong>
              <input type="range" min={min} max={max} step={step} value={crop[key]} onChange={(event) => setDraft({ ...crop, [key]: Number(event.target.value) })}
                onPointerUp={() => { if (draft) commit(draft); }} onKeyUp={() => { if (draft) commit(draft); }} onBlur={() => { if (draft) commit(draft); }} />
            </label>
          ))}
        </div>
      </details>
      <div className="album-stage__actions"><SubtleButton onClick={() => commit(defaultCrop)}>처음 상태로</SubtleButton></div>
    </section>
  );
}

export default function BookPhotoEditor({ spread, data, dataOf, book, spreads, photoIndex, photoFrame, onSelect, onSaveSlots, onSwap, addPhoto, pageLabel, canDrop, onDropTarget, onResetFrame }) {
  const inputRef = useRef(null);
  const [sheet, setSheet] = useState(null);
  const [unusedOnly, setUnusedOnly] = useState(false);
  const [replacement, setReplacement] = useState('');
  const [targetId, setTargetId] = useState('');
  const [targetSlot, setTargetSlot] = useState(null);
  const slots = getBookPhotoSlots(spread, data);
  const selected = slots[photoIndex];
  const library = data.photoLibrary ?? [];
  const photo = library.find((item) => item.id === selected?.id);
  const defaultCrop = spread.template === 'memo' ? { ...DEFAULT_BOOK_PHOTO_CROP, fit: 'contain' } : DEFAULT_BOOK_PHOTO_CROP;
  const targets = spreads.filter((item) => getBookPhotoCapacity(item) > (item.id === spread.id ? 1 : 0));
  const target = targets.find((item) => item.id === targetId);
  const targetData = target ? dataOf(target.recipe) : null;
  const destination = target && targetSlot !== null ? getBookPhotoSlots(target, targetData)[targetSlot] : null;
  const destinationPhoto = destination && library.find((item) => item.id === destination.id);
  const aspect = photoFrame.w && photoFrame.h ? (photoFrame.w * BOOK_PAGE_WIDTH) / (photoFrame.h * pageHeight(book.size)) : 1;
  const locations = new Map();
  spreads.forEach((item, index) => getBookPhotoSlots(item, item.id === spread.id ? data : dataOf(item.recipe)).forEach((slot, slotIndex) => {
    if (slot && (!locations.has(slot.id) || item.id === spread.id)) locations.set(slot.id, { id: item.id, slot: slotIndex, index });
  }));
  // 사진 고르는 목록: 이 레시피의 사진 + 이미 이 쪽에 넣은 사진. (다른 레시피에 올린 사진은 이 레시피에 보이지 않는다)
  const mine = new Set(slots.filter(Boolean).map((slot) => slot.id));
  const tray = (data.trayLibrary ?? library).concat(library.filter((item) => mine.has(item.id) && !(data.trayLibrary ?? library).some((x) => x.id === item.id)));
  const visibleTray = unusedOnly ? tray.filter((item) => !locations.has(item.id)) : tray;

  const assign = (slot, index = photoIndex) => {
    if (index < 0 || index >= slots.length) return;
    onSaveSlots(slots.map((item, i) => i === index ? slot : item));
  };
  const place = (id, index = photoIndex) => {
    if (index < 0 || index >= slots.length || slots[index]?.id === id) return;
    const from = locations.get(id);
    if (from) onSwap(from, { id: spread.id, slot: index });
    else assign({ id }, index);
    onSelect(index);
  };
  const { bind, drag } = useTrayDrag({ onDrop: place });
  const dropTarget = canDrop ? drag?.over ?? null : null;
  useEffect(() => { onDropTarget(dropTarget); }, [dropTarget, onDropTarget]);
  useEffect(() => () => onDropTarget(null), [onDropTarget]);
  const dragPhoto = drag && library.find((item) => item.id === drag.photoId);
  const upload = (event) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (file) assign({ id: addPhoto(file, file.name) });
  };
  const openMove = () => { setTargetId(targets[0]?.id ?? ''); setTargetSlot(null); setSheet('move'); };
  const close = () => setSheet(null);

  return (
    <div className="r-book-photo-tools">
      <section className="album-stage__section">
        <h2>선택한 칸 · {photoIndex + 1}번</h2>
        <div className="album-stage__summary album-editor__selection-summary"><span>{photo?.label ?? '빈 공간'}</span><strong>{photo ? '사진 배치됨' : '사진 없음'}</strong></div>
        <div className="album-stage__actions">
          <SubtleButton disabled={!tray.some((item) => item.id !== selected?.id)} onClick={() => { setReplacement(''); setSheet('replace'); }}>사진 교체</SubtleButton>
          <SubtleButton disabled={!selected} onClick={() => assign(null)}>칸에서 빼기</SubtleButton>
          <SubtleButton disabled={!selected || !targets.length} onClick={openMove}>페이지 이동</SubtleButton>
          {onResetFrame && <SubtleButton onClick={onResetFrame}>상자 위치·크기 초기화</SubtleButton>}
        </div>
      </section>
      <section className="album-stage__section album-editor__tray">
        <div className="album-editor__tray-head"><h2>사진 트레이</h2><span className="r-tray-filter" role="group" aria-label="사진 보기">
          <button type="button" className={unusedOnly ? '' : 'is-selected'} aria-pressed={!unusedOnly} onClick={() => setUnusedOnly(false)}>전체</button>
          <button type="button" className={unusedOnly ? 'is-selected' : ''} aria-pressed={unusedOnly} onClick={() => setUnusedOnly(true)}>남은 사진</button>
        </span></div>
        {tray.length > 0 && <p className="album-stage__muted">{canDrop ? '사진을 누르거나 끌어 원하는 칸에 놓을 수 있어요.' : '사진을 누르면 선택한 칸에 들어가요.'}</p>}
        <div className="album-editor__tray-strip">
          {visibleTray.length ? visibleTray.map((item) => {
            const location = locations.get(item.id);
            const label = location ? `${pageLabel(spreads, location.index)}에 사용` : '아직 안 씀';
            return <button key={item.id} type="button" className={`album-editor__tray-item${location ? '' : ' is-unused'}`}
              onClick={() => place(item.id)} aria-label={`${item.label}, ${label}`} {...(canDrop ? bind(item.id) : {})}>
              <span className="album-editor__tray-thumb r-tray-thumb"><img src={item.src} alt="" draggable={false} />{location && <i className="r-tray-check" aria-hidden="true">✓</i>}</span>
            </button>;
          }) : <p className="album-stage__muted">{unusedOnly ? '안 쓴 사진이 없어요.' : '등록한 사진이 없어요.'}</p>}
        </div>
        <input ref={inputRef} type="file" accept="image/*" hidden onChange={upload} />
        <div className="album-stage__actions"><SubtleButton onClick={() => inputRef.current?.click()}>＋ 기기에서 사진 추가</SubtleButton></div>
      </section>
      {photo && <PhotoCrop key={`${photoIndex}:${photo.id}`} photo={photo} savedCrop={selected.crop} defaultCrop={defaultCrop} aspect={aspect} onSave={(crop) => assign({ ...selected, crop })} />}
      {dragPhoto && createPortal(<div className="album-editor__ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true"><img src={dragPhoto.src} alt="" /></div>, document.body)}
      <BottomSheet open={sheet === 'replace'} onClose={close} title="사진 교체">
        <div className="album-editor__sheet-body">
          <p className="album-stage__muted">이미 다른 칸에 있는 사진을 고르면 두 사진의 위치를 교환해요.</p>
          <div className="album-editor__photo-list">
            {tray.map((item) => <button key={item.id} type="button" className={replacement === item.id ? 'is-selected' : ''} disabled={selected?.id === item.id} onClick={() => setReplacement(item.id)}>
              <span className="album-editor__photo-thumb"><img src={item.src} alt="" /></span>
              <span><strong>{item.label}</strong><small>{locations.has(item.id) ? `✓ ${pageLabel(spreads, locations.get(item.id).index)}` : ''}</small></span>
            </button>)}
          </div>
          <AlbumButton disabled={!replacement} onClick={() => { place(replacement); close(); }}>이 사진 놓기</AlbumButton>
          <SubtleButton onClick={close}>닫기</SubtleButton>
        </div>
      </BottomSheet>
      <BottomSheet open={sheet === 'move'} onClose={close} title="다른 페이지로 이동">
        <div className="album-editor__sheet-body">
          {photo && <div className="album-editor__move-source">
            <div className="album-editor__move-thumb"><img src={photo.src} alt="" /></div>
            <div><small>옮길 사진</small><strong>{photo.label}</strong><small>{pageLabel(spreads, spreads.indexOf(spread))} · {photoIndex + 1}번 칸</small></div>
          </div>}
          <section className="album-editor__move-step">
            <h3><span>1</span>어느 페이지로 옮길까요?</h3>
            <div className="album-editor__destination-pages">
              {targets.map((item) => <button key={item.id} type="button" className={item.id === targetId ? 'is-selected' : ''} onClick={() => { setTargetId(item.id); setTargetSlot(null); }}>
                <div className="r-book-spread-frame"><SpreadView spread={item} data={dataOf(item.recipe)} book={book} thumb /></div>
                <strong>{pageLabel(spreads, spreads.indexOf(item))}{item.id === spread.id ? ' (현재)' : ''}</strong>
              </button>)}
            </div>
          </section>
          {target && <section className="album-editor__move-step">
            <h3><span>2</span>미리보기에서 놓을 칸을 눌러 주세요</h3>
            <div className="album-editor__move-canvas">
              <SpreadView spread={target} data={targetData} book={book} side={target.template === 'quote' ? 'right' : 'left'}
                sel={targetSlot === null ? undefined : `photo:${targetSlot}`} photoPicker={{ blocked: target.id === spread.id ? photoIndex : null, pick: setTargetSlot }} />
            </div>
          </section>}
          <p className="album-editor__move-result" role="status">{targetSlot === null ? '놓을 칸을 선택해 주세요.' : destination ? `‘${destinationPhoto?.label ?? '사진'}’과 자리를 바꿔요.` : '선택한 빈 칸에 사진을 옮겨요.'}</p>
          <AlbumButton disabled={!target || targetSlot === null} onClick={() => {
            onSwap({ id: spread.id, slot: photoIndex }, { id: targetId, slot: targetSlot });
            if (targetId === spread.id) onSelect(targetSlot);
            close();
          }}>{destination ? '서로 바꾸기' : '이 칸으로 옮기기'}</AlbumButton>
          <SubtleButton onClick={close}>닫기</SubtleButton>
        </div>
      </BottomSheet>
    </div>
  );
}
