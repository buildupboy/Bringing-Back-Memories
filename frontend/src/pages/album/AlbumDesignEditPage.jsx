import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import BottomSheet from '../../components/common/BottomSheet.jsx';
import { AlbumButton, AlbumPage } from './AlbumUI.jsx';
import { albumDraft, getSelectedPhotos, useAlbumDraft } from './albumDraft.js';
import { ALBUM_LAYOUTS, locatePhoto } from './albumLayout.js';
import { SubtleButton } from './AlbumStage2UI.jsx';
import AlbumPageCanvas, { AlbumPhotoVisual } from './AlbumPageCanvas.jsx';

const defaultCrop = { scale: 1, x: 50, y: 50 };

export default function AlbumDesignEditPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const draft = useAlbumDraft();
  const pages = draft.albumDesign.pages;
  const pageNumber = Math.min(Math.max(Number(params.get('page')) || 1, 1), Math.max(pages.length, 1));
  const pageIndex = pageNumber - 1;
  const page = pages[pageIndex];
  const [slotIndex, setSlotIndex] = useState(0);
  const [crop, setCrop] = useState(defaultCrop);
  const [sheet, setSheet] = useState('');
  const [destinationPage, setDestinationPage] = useState(null);
  const [destinationSlot, setDestinationSlot] = useState(null);
  const [replacementPhotoId, setReplacementPhotoId] = useState(null);
  const [message, setMessage] = useState('');
  const currentSlot = page?.slots[slotIndex];
  const source = { pageIndex, slotIndex };

  useEffect(() => {
    setSlotIndex(0);
    setMessage('');
    setReplacementPhotoId(null);
  }, [pageNumber]);
  useEffect(() => {
    setCrop(currentSlot?.crop ? { ...currentSlot.crop } : defaultCrop);
  }, [pageNumber, slotIndex, currentSlot?.photoId]);

  if (!page) return <AlbumPage title="페이지 편집" onBack={() => navigate('/album/design/spec')}><SubtleButton onClick={() => navigate('/album/design/spec')}>앨범 사양 설정하기</SubtleButton></AlbumPage>;

  const changeLayout = (layout) => {
    const result = albumDraft.setAlbumPageLayout(pageIndex, layout);
    setMessage(result.error || '레이아웃을 변경했어요.');
    if (result.pages && slotIndex >= result.pages[pageIndex].slots.length) setSlotIndex(0);
  };
  const replacePhoto = (photoId) => {
    const result = albumDraft.replaceAlbumPhoto(source, photoId);
    setMessage(result.error || (result.swapped ? '두 사진의 위치를 교환했어요.' : '사진을 바꿨어요.'));
    if (result.pages) { setSheet(''); setReplacementPhotoId(null); }
  };
  const saveCrop = () => {
    const result = albumDraft.setAlbumCrop(pageIndex, slotIndex, crop);
    setMessage(result.error || '사진 표시 위치를 저장했어요.');
  };
  const resetCrop = () => {
    setCrop(defaultCrop);
    const result = albumDraft.setAlbumCrop(pageIndex, slotIndex, defaultCrop);
    setMessage(result.error || '사진 표시 위치를 초기화했어요.');
  };
  const chooseDestination = (targetPage, targetSlot) => {
    setDestinationPage(targetPage);
    setDestinationSlot(targetSlot);
  };
  const movePhoto = () => {
    const result = albumDraft.moveAlbumPhoto(source, { pageIndex: destinationPage, slotIndex: destinationSlot });
    setMessage(result.error || (result.swapped ? '두 페이지의 사진을 교환했어요.' : '사진을 옮겼어요.'));
    if (result.pages) {
      setSheet('');
      setDestinationPage(null);
      setDestinationSlot(null);
      setParams({ page: String(destinationPage + 1) });
    }
  };
  const selectedPhoto = draft.photos.find((photo) => photo.id === currentSlot?.photoId);

  return <>
    <AlbumPage title={`${pageNumber}페이지 편집`} intro="사진을 선택해 배치와 표시 위치를 조정해 주세요." onBack={() => navigate(`/album/design/preview?page=${pageNumber}`)} footer={<AlbumButton onClick={() => navigate(`/album/design/preview?page=${pageNumber}`)}>편집 저장하고 미리보기</AlbumButton>}>
      <div className="album-editor__book"><AlbumPageCanvas page={page} draft={draft} selectedSlot={slotIndex} onSlotClick={setSlotIndex} previewCrop={crop} /></div>
      <div className="album-editor__navigator"><button type="button" disabled={pageNumber <= 1} onClick={() => setParams({ page: String(pageNumber - 1) })}>← 이전</button><strong>{pageNumber} / {pages.length}페이지</strong><button type="button" disabled={pageNumber >= pages.length} onClick={() => setParams({ page: String(pageNumber + 1) })}>다음 →</button></div>
      <section className="album-stage__section"><h2>페이지 레이아웃</h2><div className="album-editor__layouts">{ALBUM_LAYOUTS.map((layout) => <button key={layout.id} type="button" className={page.layout === layout.id ? 'is-selected' : ''} aria-pressed={page.layout === layout.id} onClick={() => changeLayout(layout.id)}><span className={`album-editor__layout-icon is-${layout.id}`} aria-hidden="true">{Array.from({ length: layout.capacity }, (_, index) => <i key={index} />)}</span><strong>{layout.label}</strong></button>)}</div><p className="album-stage__muted">사진이 들어 있는 칸을 없애는 레이아웃은 선택할 수 없어요. 먼저 다른 빈 칸으로 이동해 주세요.</p></section>
      <section className="album-stage__section"><h2>선택한 칸 · {slotIndex + 1}번</h2><div className="album-stage__summary album-editor__selection-summary"><span>{selectedPhoto?.name || '빈 공간'}</span><strong>{selectedPhoto ? '사진 배치됨' : '사진 없음'}</strong></div><div className="album-stage__actions"><SubtleButton onClick={() => { setReplacementPhotoId(null); setSheet('replace'); }}>사진 교체</SubtleButton><SubtleButton disabled={!selectedPhoto} onClick={() => { setDestinationPage(null); setDestinationSlot(null); setSheet('move'); }}>페이지 이동</SubtleButton></div></section>
      {selectedPhoto && <section className="album-stage__section"><h2>확대·자르기</h2><p className="album-stage__muted">이 페이지에 보이는 사진만 조정해요. 원본은 유지됩니다.</p><div className="album-editor__crop-controls"><label>확대 <strong>{Math.round(crop.scale * 100)}%</strong><input type="range" min="1" max="2" step="0.05" value={crop.scale} onChange={(event) => setCrop({ ...crop, scale: Number(event.target.value) })} /></label><label>가로 위치 <strong>{crop.x}%</strong><input type="range" min="0" max="100" value={crop.x} onChange={(event) => setCrop({ ...crop, x: Number(event.target.value) })} /></label><label>세로 위치 <strong>{crop.y}%</strong><input type="range" min="0" max="100" value={crop.y} onChange={(event) => setCrop({ ...crop, y: Number(event.target.value) })} /></label></div><div className="album-stage__actions"><SubtleButton onClick={resetCrop}>초기화</SubtleButton><SubtleButton onClick={saveCrop}>표시 위치 저장</SubtleButton></div></section>}
      {message && <p className="album-flow__notice" role="status">{message}</p>}
    </AlbumPage>
    <BottomSheet open={sheet === 'replace'} onClose={() => setSheet('')} title="사진 교체">
      <div className="album-editor__sheet-body"><p className="album-stage__muted">이미 다른 칸에 있는 사진을 고르면 두 사진의 위치를 교환해요.</p><div className="album-editor__photo-list">{getSelectedPhotos(draft).map((photo) => { const placed = locatePhoto(pages, photo.id); return <button key={photo.id} type="button" className={replacementPhotoId === photo.id ? 'is-selected' : ''} disabled={photo.id === currentSlot?.photoId || !placed} onClick={() => setReplacementPhotoId(photo.id)}><span className="album-editor__photo-thumb"><AlbumPhotoVisual photo={photo} draft={draft} /></span><span><strong>{photo.name}</strong><small>{placed ? `${placed.pageIndex + 1}페이지 · ${placed.slotIndex + 1}번` : '미배치 · 자동 배치 필요'}</small></span></button>; })}</div><AlbumButton disabled={!replacementPhotoId} onClick={() => replacePhoto(replacementPhotoId)}>{currentSlot?.photoId ? '두 사진 교환하기' : '빈 칸에 사진 놓기'}</AlbumButton><SubtleButton onClick={() => setSheet('')}>닫기</SubtleButton></div>
    </BottomSheet>
    <BottomSheet open={sheet === 'move'} onClose={() => setSheet('')} title="다른 페이지로 이동">
      <div className="album-editor__sheet-body"><p className="album-stage__muted">이동할 페이지와 칸을 선택해 주세요. 채워진 칸을 선택하면 사진을 교환해요.</p><div className="album-editor__destination-pages">{pages.map((item, index) => <button key={item.number} type="button" className={destinationPage === index ? 'is-selected' : ''} onClick={() => { setDestinationPage(index); setDestinationSlot(null); }}><AlbumPageCanvas page={item} draft={draft} compact /><strong>{item.number}페이지</strong><small>{item.slots.filter((slot) => slot.photoId).length} / {item.slots.length}장</small></button>)}</div>{destinationPage !== null && <div className="album-editor__destination-slots">{pages[destinationPage].slots.map((slot, index) => <button key={index} type="button" disabled={destinationPage === pageIndex && index === slotIndex} className={destinationSlot === index ? 'is-selected' : ''} onClick={() => chooseDestination(destinationPage, index)}>{index + 1}번 · {slot.photoId ? '사진 교환' : '빈 칸에 이동'}</button>)}</div>}<AlbumButton disabled={destinationSlot === null} onClick={movePhoto}>{destinationSlot !== null && pages[destinationPage]?.slots[destinationSlot]?.photoId ? '사진 교환하기' : '사진 이동하기'}</AlbumButton><SubtleButton onClick={() => setSheet('')}>닫기</SubtleButton></div>
    </BottomSheet>
  </>;
}
