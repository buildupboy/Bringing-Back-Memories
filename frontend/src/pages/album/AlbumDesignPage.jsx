import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useNavigate } from './albumNavigate.js';
import { AlbumButton, AlbumPage, showAlbumToast } from './AlbumUI.jsx';
import { PageEditorHistory, PageEditorNavigator } from './AlbumEditorControls.jsx';
import { albumDraft, getSelectedPhotos, useAlbumDraft } from './albumDraft.js';
import { ALBUM_PAPERS, ALBUM_SIZES, getAlbumCoverage, getAlbumPaper, getMinimumAlbumPages, matchesAlbumLayoutSpec, validateAlbumSettings } from './albumLayout.js';
import { SubtleButton } from './AlbumStage2UI.jsx';
import { isRestorationRequested } from './albumRestoration.js';
import AlbumPageCanvas, { AlbumPhotoVisual, getAlbumCaption } from './AlbumPageCanvas.jsx';
import AlbumDesignEditPage from './AlbumDesignEditPage.jsx';
import { CoverPreview } from './AlbumCover.jsx';
import AlbumCoverEditor from './AlbumCoverEditor.jsx';
import { withCoverDefaults } from './albumCover.js';
import './AlbumDesignPage.css';

function NoPages() {
  const navigate = useNavigate();
  return <AlbumPage title="앨범 페이지가 아직 없어요" intro="앨범 사양을 정한 뒤 사진을 자동 배치해 주세요." onBack={() => navigate('/album/design/spec')}><SubtleButton onClick={() => navigate('/album/design/spec')}>앨범 사양 설정하기</SubtleButton></AlbumPage>;
}

function SpecPage() {
  const navigate = useNavigate();
  const draft = useAlbumDraft();
  const design = draft.albumDesign;
  const photos = getSelectedPhotos(draft);
  const minimumPages = getMinimumAlbumPages(photos.length);
  const error = validateAlbumSettings(photos.length, design.pageCount);
  const [acknowledged, setAcknowledged] = useState(false);
  const [arrangeError, setArrangeError] = useState('');
  const hasPages = design.pages.length > 0;
  const specChanged = hasPages && !matchesAlbumLayoutSpec(design, photos.map((photo) => photo.id));
  const paper = getAlbumPaper(design.paper);
  const arrange = () => {
    if (hasPages && !acknowledged) return;
    const result = albumDraft.autoArrangeAlbum();
    if (result.error) { setArrangeError(result.error); return; }
    navigate('/album/design/preview');
  };
  return (
    <AlbumPage title="어떤 크기의 사진첩을 만들까요?" intro="표지를 제외한 내지 사양을 먼저 정해 주세요." onBack={() => navigate('/album/restore/done')} footer={<AlbumButton disabled={!!error || (hasPages && !acknowledged)} onClick={arrange}>앨범 자동 배치하기</AlbumButton>}>
      <p className="album-flow__note">크기, 페이지 수, 종이 질감은 나중에 다시 바꿀 수 있어요. 최종 금액은 제작 신청 단계에서 안내해 드려요.</p>
      <section className="album-stage__section"><h2>앨범 크기</h2><div className="album-editor__size-list">{ALBUM_SIZES.map((size) => <button key={size.id} type="button" className={`album-editor__size-card${design.size === size.id ? ' is-selected' : ''}`} onClick={() => { albumDraft.setAlbumSize(size.id); setAcknowledged(false); }} aria-pressed={design.size === size.id}><span className={`album-editor__size-icon is-${size.id}`} aria-hidden="true" /><span><strong>{size.label}</strong><small>{size.ratio} · {size.description}</small></span><span aria-hidden="true">{design.size === size.id ? '✓' : ''}</span></button>)}</div></section>
      <section className="album-stage__section"><h2>내지 페이지 수</h2><div className="album-stage__summary"><span>앨범 사진 {photos.length}장 · 배치 최소 {minimumPages}페이지</span><strong>선택한 내지 {design.pageCount || 0}페이지</strong></div><label className="album-stage__field">페이지 수<input type="number" min={minimumPages} max="500" step="1" value={Number.isFinite(design.pageCount) ? design.pageCount : ''} onChange={(event) => { albumDraft.setAlbumPageCount(event.target.value); setAcknowledged(false); }} /></label><div className="album-editor__page-choices">{[...new Set([minimumPages, 2, 4, 8].filter((count) => count >= minimumPages))].map((count) => <button key={count} type="button" className={design.pageCount === count ? 'is-selected' : ''} onClick={() => { albumDraft.setAlbumPageCount(count); setAcknowledged(false); }}>{count === minimumPages ? `추천 ${count}페이지` : `${count}페이지`}</button>)}</div><p className="album-stage__muted">한 페이지에 최대 4장까지 배치하고 빈 칸을 둘 수 있어요.</p>{error && <p className="album-stage__error" role="alert">{error}</p>}</section>
      {!photos.length && <SubtleButton onClick={() => navigate('/album/photos')}>앨범 사진 선택하기</SubtleButton>}
      <section className="album-stage__section">
        <h2 id="album-inner-paper">내지 종이 질감</h2>
        <div className="album-editor__page-choices album-editor__paper-choices" role="group" aria-labelledby="album-inner-paper">
          {ALBUM_PAPERS.map((option) => <button key={option.id} type="button" className={paper.id === option.id ? 'is-selected' : ''} aria-pressed={paper.id === option.id} onClick={() => albumDraft.setAlbumPaper(option.id)}>{option.label}</button>)}
        </div>
        <p className="album-stage__muted">{paper.description}</p>
      </section>
      {hasPages && <div className="album-editor__warning"><strong>{specChanged ? '현재 설정과 기존 페이지 구성이 달라요.' : '기존 페이지 구성이 있어요.'}</strong><p>자동 배치를 다시 실행하면 페이지 순서, 레이아웃, 자르기와 이동·교환 편집이 새 구성으로 바뀝니다. 원본 사진과 추억 기록은 유지돼요.</p><label><input type="checkbox" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} /> 기존 편집을 바꾸고 다시 배치하기</label><SubtleButton onClick={() => navigate('/album/design/preview')}>기존 편집 계속 보기</SubtleButton></div>}
      {arrangeError && <p className="album-stage__error" role="alert">{arrangeError}</p>}
    </AlbumPage>
  );
}

function usePageNumber(total) {
  const [params, setParams] = useSearchParams();
  const number = Math.min(Math.max(Number(params.get('page')) || 1, 1), Math.max(total, 1));
  const setNumber = (value) => setParams({ page: String(value) }, { replace: true });
  return [number, setNumber];
}

function PreviewPage() {
  const navigate = useNavigate();
  const draft = useAlbumDraft();
  const design = draft.albumDesign;
  const [number, setNumber] = usePageNumber(design.pages.length);
  const [error, setError] = useState('');
  if (!design.pages.length) return <NoPages />;
  const page = design.pages[number - 1];
  const photoIds = getSelectedPhotos(draft).map((photo) => photo.id);
  const coverage = getAlbumCoverage(design.pages, photoIds);
  const needsArrange = !matchesAlbumLayoutSpec(design, photoIds) || design.pages.length !== design.pageCount || coverage.extra.length > 0 || coverage.duplicates.length > 0;
  const unplacedCount = coverage.missing.length;
  const history = draft.pageHistory;
  // 미리보기에서 사진을 끌어 같은 페이지의 다른 칸과 위치를 바꾼다. (빈 칸이면 이동)
  const swapSlots = (from, to) => {
    const result = albumDraft.moveAlbumPhoto({ pageIndex: number - 1, slotIndex: from }, { pageIndex: number - 1, slotIndex: to });
    if (result.error) { setError(result.error); return; }
    setError('');
    showAlbumToast(result.swapped ? '두 사진의 위치를 바꿨어요.' : '사진을 옮겼어요.');
  };
  const undo = () => { const result = albumDraft.undoAlbumEdit(); if (result.error) setError(result.error); else { setError(''); showAlbumToast('편집을 되돌렸어요.'); } };
  const redo = () => { const result = albumDraft.redoAlbumEdit(); if (result.error) setError(result.error); else { setError(''); showAlbumToast('편집을 다시 적용했어요.'); } };
  const confirm = () => {
    const result = albumDraft.confirmAlbumLayout();
    if (result.error) { setError(result.error); return; }
    navigate('/album/design/cover');
  };
  return (
    <AlbumPage title="우리 가족의 사진첩이 완성되고 있어요" intro="자동 배치된 내지 페이지를 넘겨 보며 필요한 곳을 고쳐 주세요." onBack={() => navigate('/album/design/spec')} footer={<AlbumButton disabled={needsArrange || unplacedCount > 0} onClick={confirm}>앨범 구성 확정</AlbumButton>}>
      {needsArrange && <div className="album-editor__warning" role="alert">사진 목록이나 앨범 사양이 변경됐어요. 기존 편집은 유지 중이며, 새 설정을 적용하려면 자동 배치를 다시 실행해 주세요.<SubtleButton onClick={() => navigate('/album/design/spec')}>사양 설정으로 이동</SubtleButton></div>}
      {!needsArrange && unplacedCount > 0 && <div className="album-editor__warning" role="status">사진 {unplacedCount}장이 아직 배치되지 않았어요. 페이지 편집에서 트레이의 사진을 빈 칸에 넣어 주세요.<SubtleButton onClick={() => navigate(`/album/design/edit?page=${number}`)}>사진 배치하기</SubtleButton></div>}
      <PageEditorHistory onUndo={undo} onRedo={redo} canUndo={Boolean(history.past.length)} canRedo={Boolean(history.future.length)} />
      <div className="album-editor__book">
        <AlbumPageCanvas page={page} draft={draft} onSlotSwap={swapSlots} />
        <p className="album-editor__paper-label">내지 · {getAlbumPaper(design.paper).label}</p>
      </div>
      <p className="album-editor__gesture-hint">사진을 꾹 누른 채(마우스는 끌어서) 다른 칸으로 옮기면 자리가 바뀌어요. 다른 페이지로 옮기거나 더 자세히 고치려면 '이 페이지 편집'을 눌러 주세요.</p>
      <details className="album-editor__photo-details"><summary>이 페이지의 사진 정보</summary><div>{page.slots.filter((slot) => slot.photoId).map((slot) => { const photo = draft.photos.find((item) => item.id === slot.photoId); const info = draft.photoInfo[slot.photoId] || {}; const caption = getAlbumCaption(draft, slot.photoId); return <article key={slot.photoId}><strong>{info.title || photo?.name || '사진'}</strong><small>{[info.date, info.place, info.people].filter(Boolean).join(' · ') || '사진 정보 없음'} · {isRestorationRequested(draft, slot.photoId) ? 'AI 복원본 사용' : '원본 그대로 사용'}</small>{caption && <p>{caption}</p>}{draft.qrLinks[slot.photoId] && <small>목소리 QR 연결</small>}{draft.videoQrVideos[slot.photoId] && <small>동영상 QR 연결</small>}</article>; })}{!page.slots.some((slot) => slot.photoId) && <p className="album-stage__muted">이 페이지는 비어 있어요.</p>}</div></details>
      <PageEditorNavigator label={`${number} / ${design.pages.length}페이지`} hasPrevious={number > 1} hasNext={number < design.pages.length} onPrevious={() => setNumber(number - 1)} onNext={() => setNumber(number + 1)} />
      <div className="album-stage__actions"><SubtleButton onClick={() => navigate(`/album/design/pages?page=${number}`)}>전체 페이지 보기</SubtleButton><SubtleButton onClick={() => navigate(`/album/design/edit?page=${number}`)}>이 페이지 편집</SubtleButton></div>
      <p className="album-flow__note">페이지에는 사진 ID와 표시 위치만 저장해요. 사진의 원본과 사진 정보·목소리 QR·동영상 QR 연결은 그대로 유지됩니다.</p>
      {error && <p className="album-stage__error" role="alert">{error}</p>}
    </AlbumPage>
  );
}

function AllPages() {
  const navigate = useNavigate();
  const draft = useAlbumDraft();
  const pages = draft.albumDesign.pages;
  const [current] = usePageNumber(pages.length);
  if (!pages.length) return <NoPages />;
  return <AlbumPage title="전체 페이지 보기" intro="페이지를 선택하면 해당 내지로 이동해요." onBack={() => navigate(`/album/design/preview?page=${current}`)}><div className="album-editor__all-pages">{pages.map((page) => <button key={page.number} type="button" className={`album-editor__page-tile${page.number === current ? ' is-current' : ''}`} onClick={() => navigate(`/album/design/preview?page=${page.number}`)}><AlbumPageCanvas page={page} draft={draft} compact /><strong>{page.number}페이지</strong><small>{page.slots.filter((slot) => slot.photoId).length}장</small></button>)}</div></AlbumPage>;
}

export { CoverPreview };

function CoverPage() {
  const navigate = useNavigate();
  const draft = useAlbumDraft();
  const design = draft.albumDesign;
  const [error, setError] = useState('');
  if (!design.confirmed) return <NoPages />;
  const photos = getSelectedPhotos(draft);
  const complete = () => {
    const result = albumDraft.completeAlbumCover();
    if (result.error) { setError(result.error); return; }
    navigate('/album/design/done');
  };
  const cover = withCoverDefaults(design.cover);
  return <AlbumPage title="우리만의 앨범을 꾸며볼까요?" intro="표지 스타일, 제목 글씨체, 사진을 골라 나만의 표지를 만들어 보세요." onBack={() => navigate('/album/design/preview')} footer={<AlbumButton disabled={!cover.title.trim() || !cover.photoId} onClick={complete}>표지 디자인 완료</AlbumButton>}>
    <AlbumCoverEditor value={cover} photos={photos} onChange={albumDraft.setAlbumCover}
      renderPhoto={(photo) => <AlbumPhotoVisual key={photo.id} photo={photo} draft={draft} />} />
    <p className="album-flow__note">표지에도 사진별 최종 사용 버전을 표시해요. 표지 설정은 페이지 구성과 별도로 저장됩니다.</p>
    {error && <p className="album-stage__error" role="alert">{error}</p>}
  </AlbumPage>;
}

function DonePage() {
  const navigate = useNavigate();
  const draft = useAlbumDraft();
  const design = draft.albumDesign;
  if (!design.coverComplete) return <NoPages />;
  return <AlbumPage title="신청할 앨범 구성을 준비했어요" intro="완성한 표지와 페이지 구성을 확인하고 제작을 신청해 보세요." onBack={() => navigate('/album/design/cover')} footer={<AlbumButton onClick={() => navigate('/album/order/final')}>제작 내용 확인하기</AlbumButton>}>
    <CoverPreview draft={draft} />
    <div className="album-stage__summary"><span>{ALBUM_SIZES.find((size) => size.id === design.size)?.label} · 내지 {design.pageCount}페이지 · {getAlbumPaper(design.paper).label}</span><strong>{getSelectedPhotos(draft).length}장</strong></div>
    <p className="album-flow__note">다음 화면에서 제작 내용과 예상 견적을 확인할 수 있어요.</p>
    <div className="album-stage__actions"><SubtleButton onClick={() => navigate('/album/design/preview')}>페이지 다시 보기</SubtleButton><SubtleButton onClick={() => navigate('/album/design/cover')}>표지 수정하기</SubtleButton></div>
  </AlbumPage>;
}

export default function AlbumDesignPage({ step = 'spec' }) {
  if (step === 'preview') return <PreviewPage />;
  if (step === 'pages') return <AllPages />;
  if (step === 'edit') return <AlbumDesignEditPage />;
  if (step === 'cover') return <CoverPage />;
  if (step === 'done') return <DonePage />;
  return <SpecPage />;
}
