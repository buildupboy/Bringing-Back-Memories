import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useNavigate } from './albumNavigate.js';
import BottomSheet from '../../components/common/BottomSheet.jsx';
import { AlbumButton, AlbumPage, showAlbumToast } from './AlbumUI.jsx';
import { albumDraft, getSelectedPhotos, useAlbumDraft } from './albumDraft.js';
import { ALBUM_LAYOUTS, locatePhoto } from './albumLayout.js';
import { SubtleButton } from './AlbumStage2UI.jsx';
import AlbumPageCanvas, { AlbumPhotoVisual, cropStyle } from './AlbumPageCanvas.jsx';
import { useCropGestures, useTrayDrag } from './albumGestures.js';
import { PhotoImage } from './AlbumStage2UI.jsx';
import { countLowResolution, describeQuality, getSlotQuality } from './albumQuality.js';

const defaultCrop = { scale: 1, x: 50, y: 50, fit: 'cover' };

// 선택한 칸에 사진이 보이는 모습. 사진을 끌어 보이는 부분을 맞추고, 두 손가락·마우스 휠로 확대한다.
function CropStage({ photo, draft, crop, aspect, onChange, onCommit }) {
  const { ref, handlers } = useCropGestures({ crop, onChange, onCommit });
  return (
    <div className="album-editor__crop-stage" style={{ aspectRatio: aspect, width: `min(100%, calc(52vh * ${aspect}))` }} ref={ref} {...handlers} role="img" aria-label="사진이 칸에 보이는 모습. 끌어서 위치를 바꿀 수 있어요.">
      <div className="album-editor__slot-frame"><div className="album-editor__slot-image" style={cropStyle(crop)}><AlbumPhotoVisual photo={photo} draft={draft} /></div></div>
    </div>
  );
}

export default function AlbumDesignEditPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const draft = useAlbumDraft();
  const pages = draft.albumDesign.pages;
  const pageNumber = Math.min(Math.max(Number(params.get('page')) || 1, 1), Math.max(pages.length, 1));
  const pageIndex = pageNumber - 1;
  const page = pages[pageIndex];
  const [requestedSlot, setSlotIndex] = useState(0);
  const slotIndex = Math.min(requestedSlot, Math.max(0, (page?.slots.length ?? 0) - 1));
  const [crop, setCrop] = useState(defaultCrop);
  const [sheet, setSheet] = useState('');
  const [destinationPage, setDestinationPage] = useState(null);
  const [destinationSlot, setDestinationSlot] = useState(null);
  const [replacementPhotoId, setReplacementPhotoId] = useState(null);
  const [message, setMessage] = useState('');
  const currentSlot = page?.slots[slotIndex];
  const source = { pageIndex, slotIndex };
  // 크롭 조정 영역이 실제 칸과 같은 비율이 되도록 선택한 칸의 가로세로 비율을 읽는다.
  const bookRef = useRef(null);
  const [aspect, setAspect] = useState(1);
  useLayoutEffect(() => {
    const measure = () => {
      const frame = bookRef.current?.querySelector('.album-editor__slot.is-selected .album-editor__slot-frame');
      const rect = frame?.getBoundingClientRect();
      if (rect?.width && rect?.height) setAspect(Math.round((rect.width / rect.height) * 1000) / 1000);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [pageNumber, slotIndex, page?.layout, draft.albumDesign.size, currentSlot?.photoId]);

  useEffect(() => {
    setSlotIndex(0);
    setMessage('');
    setReplacementPhotoId(null);
  }, [pageNumber]);
  useEffect(() => {
    setCrop(currentSlot?.crop ? { ...currentSlot.crop } : defaultCrop);
  }, [pageNumber, slotIndex, currentSlot?.photoId, currentSlot?.crop]);

  const changeLayout = (layout) => {
    const result = albumDraft.setAlbumPageLayout(pageIndex, layout);
    if (result.error) { setMessage(result.error); return; }
    setMessage('');
    if (slotIndex >= result.pages[pageIndex].slots.length) setSlotIndex(0);
    if (result.returnedCount) {
      setTrayUnusedOnly(true);
      showAlbumToast(`사진 ${result.returnedCount}장을 트레이로 옮겼어요.`);
    } else showAlbumToast('레이아웃을 변경했어요.');
  };
  const replacePhoto = (photoId) => {
    const result = albumDraft.replaceAlbumPhoto(source, photoId);
    setMessage(result.error || (result.swapped ? '두 사진의 위치를 교환했어요.' : result.placed ? '트레이의 사진을 넣었어요.' : '사진을 바꿨어요.'));
    if (result.pages) { setSheet(''); setReplacementPhotoId(null); }
  };
  const resetCrop = () => {
    setCrop(defaultCrop);
    const result = albumDraft.setAlbumCrop(pageIndex, slotIndex, defaultCrop);
    if (result.error) setMessage(result.error);
    else showAlbumToast('사진 위치를 처음 상태로 되돌렸어요.');
  };
  const chooseDestination = (targetPage, targetSlot) => {
    setDestinationPage(targetPage);
    setDestinationSlot(targetSlot);
  };
  const movePhoto = () => {
    const result = albumDraft.moveAlbumPhoto(source, { pageIndex: destinationPage ?? pageIndex, slotIndex: destinationSlot });
    setMessage(result.error || (result.swapped ? '두 페이지의 사진을 교환했어요.' : '사진을 옮겼어요.'));
    if (result.pages) {
      setSheet('');
      setDestinationPage(null);
      setDestinationSlot(null);
      setParams({ page: String((destinationPage ?? pageIndex) + 1) }, { replace: true });
    }
  };
  const selectedPhoto = draft.photos.find((photo) => photo.id === currentSlot?.photoId);
  // 이동 시트: 아직 페이지를 고르지 않았다면 현재 페이지를 기본으로 보여 준다.
  const moveTarget = { page: destinationPage ?? pageIndex };
  const targetSlotPhoto = destinationSlot !== null ? pages[moveTarget.page]?.slots[destinationSlot]?.photoId : null;
  const targetSlotName = targetSlotPhoto ? (draft.photoInfo[targetSlotPhoto]?.title || draft.photos.find((photo) => photo.id === targetSlotPhoto)?.name || '사진') : '';
  const history = draft.pageHistory;
  // 사진 트레이: 앨범에 담은 사진이 어느 페이지에 있는지, 아직 칸에 없는 사진은 무엇인지 보여 준다.
  const [trayUnusedOnly, setTrayUnusedOnly] = useState(false);
  const trayPhotos = getSelectedPhotos(draft).map((photo) => ({ photo, place: locatePhoto(pages, photo.id) }));
  const unusedCount = trayPhotos.filter((item) => !item.place).length;
  const visibleTray = trayUnusedOnly ? trayPhotos.filter((item) => !item.place) : trayPhotos;
  const placeFromTray = (photoId, targetSlot = slotIndex) => {
    const result = albumDraft.replaceAlbumPhoto({ pageIndex, slotIndex: targetSlot }, photoId);
    if (result.error) { setMessage(result.error); return; }
    setSlotIndex(targetSlot);
    showAlbumToast(result.swapped ? '두 사진의 위치를 바꿨어요.' : '사진을 칸에 넣었어요.');
    const placedAt = locatePhoto(result.pages, photoId);
    if (placedAt && placedAt.pageIndex !== pageIndex) setParams({ page: String(placedAt.pageIndex + 1) }, { replace: true });
  };
  const { bind: bindTray, drag: trayDrag } = useTrayDrag({ onDrop: (photoId, targetSlot) => placeFromTray(photoId, targetSlot) });
  if (!page) return <AlbumPage title="페이지 편집" onBack={() => navigate('/album/design/spec')}><SubtleButton onClick={() => navigate('/album/design/spec')}>앨범 사양 설정하기</SubtleButton></AlbumPage>;

  const trayDragPhoto = trayDrag ? draft.photos.find((photo) => photo.id === trayDrag.photoId) : null;
  const removeFromSlot = () => {
    const result = albumDraft.removeAlbumPhoto(source);
    if (result.error) setMessage(result.error); else showAlbumToast('사진을 칸에서 빼서 트레이로 돌려보냈어요.');
  };
  const lowCount = countLowResolution(pages, draft.photos, draft.albumDesign.size);
  const quality = selectedPhoto ? getSlotQuality(selectedPhoto, { layout: page.layout, size: draft.albumDesign.size, crop }) : null;
  // 캔버스 제스처: 끌기·확대가 끝나면 저장하고, 칸 사이 교환은 같은 페이지 안에서 처리한다.
  const commitCrop = (next) => {
    setCrop(next);
    const result = albumDraft.setAlbumCrop(pageIndex, slotIndex, next);
    if (result.error) setMessage(result.error);
  };
  const swapSlots = (from, to) => {
    const result = albumDraft.moveAlbumPhoto({ pageIndex, slotIndex: from }, { pageIndex, slotIndex: to });
    if (result.error) { setMessage(result.error); return; }
    setSlotIndex(to);
    showAlbumToast(result.swapped ? '두 사진의 위치를 바꿨어요.' : '사진을 옮겼어요.');
  };
  const undo = () => { const result = albumDraft.undoAlbumEdit(); if (result.error) setMessage(result.error); else showAlbumToast('편집을 되돌렸어요.'); };
  const redo = () => { const result = albumDraft.redoAlbumEdit(); if (result.error) setMessage(result.error); else showAlbumToast('편집을 다시 적용했어요.'); };

  return <>
    <AlbumPage title={`${pageNumber}페이지 편집`} intro="사진을 선택해 배치와 표시 위치를 조정해 주세요." onBack={() => navigate(`/album/design/preview?page=${pageNumber}`)} footer={<AlbumButton onClick={() => navigate(`/album/design/preview?page=${pageNumber}`)}>편집 저장하고 미리보기</AlbumButton>}>
      <div className="album-editor__history"><button type="button" onClick={undo} disabled={!history.past.length}>↶ 되돌리기</button><button type="button" onClick={redo} disabled={!history.future.length}>다시 실행 ↷</button></div>
      <div className="album-editor__book" ref={bookRef}><AlbumPageCanvas page={page} draft={draft} selectedSlot={slotIndex} onSlotClick={setSlotIndex} previewCrop={crop} onSlotSwap={swapSlots} dropSlot={trayDrag?.over ?? null} showQuality /></div>
      <p className="album-editor__gesture-hint">사진을 끌어서 다른 칸이나 빈 칸으로 옮길 수 있어요. 터치는 칸을 길게 누른 채 끌어 주세요. 사진이 잘려 보이면 아래 '사진 보이는 부분 조정'에서 맞출 수 있어요.</p>
      <div className="album-editor__navigator"><button type="button" disabled={pageNumber <= 1} onClick={() => setParams({ page: String(pageNumber - 1) }, { replace: true })}>← 이전</button><strong>{pageNumber} / {pages.length}페이지</strong><button type="button" disabled={pageNumber >= pages.length} onClick={() => setParams({ page: String(pageNumber + 1) }, { replace: true })}>다음 →</button></div>
      <section className="album-stage__section"><h2>페이지 레이아웃</h2><div className="album-editor__layouts">{ALBUM_LAYOUTS.map((layout) => <button key={layout.id} type="button" className={page.layout === layout.id ? 'is-selected' : ''} aria-pressed={page.layout === layout.id} onClick={() => changeLayout(layout.id)}><span className={`album-editor__layout-icon is-${layout.id}`} aria-hidden="true">{Array.from({ length: layout.capacity }, (_, index) => <i key={index} />)}</span><strong>{layout.label}</strong></button>)}</div><p className="album-stage__muted">칸이 줄면 남는 사진은 아래 사진 트레이로 옮겨져요.</p></section>
      <section className="album-stage__section"><h2>선택한 칸 · {slotIndex + 1}번</h2><div className="album-stage__summary album-editor__selection-summary"><span>{selectedPhoto?.name || '빈 공간'}</span><strong>{selectedPhoto ? '사진 배치됨' : '사진 없음'}</strong></div>{quality && <p className={`album-editor__quality-note is-${quality.level}`} role="status">{quality.level === 'low' ? '⚠ ' : ''}{describeQuality(quality)}</p>}<div className="album-stage__actions"><SubtleButton onClick={() => { setReplacementPhotoId(null); setSheet('replace'); }}>사진 교체</SubtleButton><SubtleButton disabled={!selectedPhoto} onClick={removeFromSlot}>칸에서 빼기</SubtleButton><SubtleButton disabled={!selectedPhoto} onClick={() => { setDestinationPage(null); setDestinationSlot(null); setSheet('move'); }}>페이지 이동</SubtleButton></div></section>
      <section className="album-stage__section album-editor__tray">
        <div className="album-editor__tray-head"><h2>사진 트레이</h2><button type="button" className={trayUnusedOnly ? 'is-selected' : ''} aria-pressed={trayUnusedOnly} onClick={() => setTrayUnusedOnly(!trayUnusedOnly)}>미사용 {unusedCount}장만</button></div>
        <p className="album-stage__muted">{unusedCount ? `아직 칸에 없는 사진이 ${unusedCount}장 있어요. 모든 사진을 배치해야 앨범 구성을 확인할 수 있어요.` : '앨범에 담은 모든 사진이 배치돼 있어요.'} 사진을 누르면 선택한 칸에 들어가고, 끌어서 원하는 칸에 놓을 수도 있어요.</p>
        <div className="album-editor__tray-strip">{visibleTray.length ? visibleTray.map(({ photo, place }) => <button key={photo.id} type="button" className={`album-editor__tray-item${place ? '' : ' is-unused'}`} onClick={() => placeFromTray(photo.id)} aria-label={`${photo.name}, ${place ? `${place.pageIndex + 1}페이지에 있음` : '아직 배치 안 됨'}`} {...bindTray(photo.id)}><span className="album-editor__tray-thumb"><PhotoImage photo={photo} /></span><small>{place ? `${place.pageIndex + 1}페이지` : '미사용'}</small></button>) : <p className="album-stage__muted">미사용 사진이 없어요.</p>}</div>
      </section>
      {selectedPhoto && <section className="album-stage__section"><h2>사진 보이는 부분 조정</h2><p className="album-stage__muted">세로로 긴 사진이 잘릴 때는 아래 사진을 끌어서 보이는 부분을 맞추거나 '전체 보이기'를 선택해 주세요. 이 페이지에 보이는 모습만 바뀌고 원본은 그대로예요.</p>
        <div className="album-editor__fit-toggle" role="group" aria-label="사진 맞춤 방식">
          <button type="button" className={crop.fit !== 'contain' ? 'is-selected' : ''} aria-pressed={crop.fit !== 'contain'} onClick={() => commitCrop({ ...crop, fit: 'cover' })}>꽉 채우기</button>
          <button type="button" className={crop.fit === 'contain' ? 'is-selected' : ''} aria-pressed={crop.fit === 'contain'} onClick={() => commitCrop({ ...defaultCrop, fit: 'contain' })}>전체 보이기</button>
        </div>
        <div className="album-editor__crop-wrap"><CropStage photo={selectedPhoto} draft={draft} crop={crop} aspect={aspect} onChange={setCrop} onCommit={commitCrop} /></div>
        <p className="album-editor__gesture-hint">끌어서 위치 이동 · 두 손가락 또는 마우스 휠로 확대·축소</p>
        <details className="album-editor__crop-details"><summary>슬라이더로 세부 조정</summary><p className="album-stage__muted">슬라이더에서 손을 떼면 자동으로 저장돼요.</p><div className="album-editor__crop-controls"><label>확대 <strong>{Math.round(crop.scale * 100)}%</strong><input type="range" min="1" max="2" step="0.05" onPointerUp={() => commitCrop(crop)} onKeyUp={() => commitCrop(crop)} value={crop.scale} onChange={(event) => setCrop({ ...crop, scale: Number(event.target.value) })} /></label><label>가로 위치 <strong>{crop.x}%</strong><input type="range" min="0" max="100" onPointerUp={() => commitCrop(crop)} onKeyUp={() => commitCrop(crop)} value={crop.x} onChange={(event) => setCrop({ ...crop, x: Number(event.target.value) })} /></label><label>세로 위치 <strong>{crop.y}%</strong><input type="range" min="0" max="100" onPointerUp={() => commitCrop(crop)} onKeyUp={() => commitCrop(crop)} value={crop.y} onChange={(event) => setCrop({ ...crop, y: Number(event.target.value) })} /></label></div></details><div className="album-stage__actions"><SubtleButton onClick={resetCrop}>처음 상태로</SubtleButton></div></section>}
      {lowCount > 0 && <p className="album-editor__quality-note is-low" role="status">⚠ 해상도가 낮은 칸이 앨범 전체에 {lowCount}곳 있어요. 해당 칸에 '⚠ 해상도 낮음'이 표시돼요.</p>}
      {message && <p className="album-flow__notice" role="status">{message}</p>}
      {trayDrag && <div className="album-editor__ghost" style={{ left: trayDrag.x, top: trayDrag.y }} aria-hidden="true"><PhotoImage photo={trayDragPhoto} /></div>}
    </AlbumPage>
    <BottomSheet open={sheet === 'replace'} onClose={() => setSheet('')} title="사진 교체">
      <div className="album-editor__sheet-body"><p className="album-stage__muted">이미 다른 칸에 있는 사진을 고르면 두 사진의 위치를 교환해요.</p><div className="album-editor__photo-list">{getSelectedPhotos(draft).map((photo) => { const placed = locatePhoto(pages, photo.id); return <button key={photo.id} type="button" className={replacementPhotoId === photo.id ? 'is-selected' : ''} disabled={photo.id === currentSlot?.photoId || !placed} onClick={() => setReplacementPhotoId(photo.id)}><span className="album-editor__photo-thumb"><AlbumPhotoVisual photo={photo} draft={draft} /></span><span><strong>{photo.name}</strong><small>{placed ? `${placed.pageIndex + 1}페이지 · ${placed.slotIndex + 1}번` : '미배치 · 자동 배치 필요'}</small></span></button>; })}</div><AlbumButton disabled={!replacementPhotoId} onClick={() => replacePhoto(replacementPhotoId)}>{currentSlot?.photoId ? '두 사진 교환하기' : '빈 칸에 사진 놓기'}</AlbumButton><SubtleButton onClick={() => setSheet('')}>닫기</SubtleButton></div>
    </BottomSheet>
    <BottomSheet open={sheet === 'move'} onClose={() => setSheet('')} title="다른 페이지로 이동">
      <div className="album-editor__sheet-body">
        <div className="album-editor__move-source">
          <div className="album-editor__move-thumb"><AlbumPhotoVisual photo={selectedPhoto} draft={draft} /></div>
          <div><small>옮길 사진</small><strong>{draft.photoInfo[selectedPhoto?.id]?.title || selectedPhoto?.name || '사진'}</strong><small>지금 {pageNumber}페이지 · {slotIndex + 1}번째 칸</small></div>
        </div>
        <section className="album-editor__move-step">
          <h3><span>1</span>어느 페이지로 옮길까요?</h3>
          <div className="album-editor__destination-pages">{pages.map((item, index) => <button key={item.number} type="button" className={moveTarget.page === index ? 'is-selected' : ''} onClick={() => { setDestinationPage(index); setDestinationSlot(null); }}><AlbumPageCanvas page={item} draft={draft} compact /><strong>{item.number}페이지{index === pageIndex ? ' (현재)' : ''}</strong><small>{item.slots.filter((slot) => slot.photoId).length} / {item.slots.length}장</small></button>)}</div>
        </section>
        <section className="album-editor__move-step">
          <h3><span>2</span>{moveTarget.page + 1}페이지에서 놓을 칸을 눌러 주세요</h3>
          <div className="album-editor__move-canvas"><AlbumPageCanvas page={pages[moveTarget.page]} draft={draft} selectedSlot={destinationSlot} markSlot={moveTarget.page === pageIndex ? slotIndex : null} onSlotClick={(index) => { if (moveTarget.page === pageIndex && index === slotIndex) return; chooseDestination(moveTarget.page, index); }} /></div>
        </section>
        <p className="album-editor__move-result" role="status">{destinationSlot === null ? '놓을 칸을 선택하면 어떻게 바뀌는지 알려 드려요.' : targetSlotPhoto ? `${destinationSlot + 1}번째 칸의 '${targetSlotName}' 사진과 서로 자리를 바꿔요.` : `${destinationSlot + 1}번째 빈 칸으로 사진을 옮겨요.`}</p>
        <AlbumButton disabled={destinationSlot === null} onClick={movePhoto}>{targetSlotPhoto ? '서로 바꾸기' : '이 칸으로 옮기기'}</AlbumButton>
        <SubtleButton onClick={() => setSheet('')}>닫기</SubtleButton>
      </div>
    </BottomSheet>
  </>;
}
