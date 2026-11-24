import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlbumButton, AlbumPage } from './AlbumUI.jsx';
import { albumDraft, getSelectedPhotos, useAlbumDraft } from './albumDraft.js';
import { ALBUM_SIZES, getAlbumCoverage, getMinimumAlbumPages, validateAlbumSettings } from './albumLayout.js';
import { PhotoGrid, SubtleButton } from './AlbumStage2UI.jsx';
import { isRestorationRequested } from './albumRestoration.js';
import AlbumPageCanvas, { AlbumPhotoVisual, getAlbumCaption } from './AlbumPageCanvas.jsx';
import AlbumDesignEditPage from './AlbumDesignEditPage.jsx';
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
  const specChanged = hasPages && (design.generatedSpec?.size !== design.size || design.generatedSpec?.pageCount !== design.pageCount || getAlbumCoverage(design.pages, photos.map((photo) => photo.id)).missing.length > 0 || getAlbumCoverage(design.pages, photos.map((photo) => photo.id)).extra.length > 0);
  const arrange = () => {
    if (hasPages && !acknowledged) return;
    const result = albumDraft.autoArrangeAlbum();
    if (result.error) { setArrangeError(result.error); return; }
    navigate('/album/design/preview');
  };
  return (
    <AlbumPage title="어떤 크기의 사진첩을 만들까요?" intro="표지를 제외한 내지 사양을 먼저 정해 주세요." onBack={() => navigate('/album/restore/done')} footer={<AlbumButton disabled={!!error || (hasPages && !acknowledged)} onClick={arrange}>앨범 자동 배치하기</AlbumButton>}>
      <p className="album-flow__note">아래 크기와 페이지 수는 편집 체험을 위한 임시 규격이에요. 실제 인쇄 규격과 가격은 추후 확정됩니다.</p>
      <section className="album-stage__section"><h2>앨범 크기</h2><div className="album-editor__size-list">{ALBUM_SIZES.map((size) => <button key={size.id} type="button" className={`album-editor__size-card${design.size === size.id ? ' is-selected' : ''}`} onClick={() => { albumDraft.setAlbumSize(size.id); setAcknowledged(false); }} aria-pressed={design.size === size.id}><span className={`album-editor__size-icon is-${size.id}`} aria-hidden="true" /><span><strong>{size.label}</strong><small>{size.ratio} · {size.description}</small></span><span aria-hidden="true">{design.size === size.id ? '✓' : ''}</span></button>)}</div></section>
      <section className="album-stage__section"><h2>내지 페이지 수</h2><div className="album-stage__summary"><span>앨범 사진 {photos.length}장 · 배치 최소 {minimumPages}페이지</span><strong>선택한 내지 {design.pageCount || 0}페이지</strong></div><label className="album-stage__field">페이지 수<input type="number" min={minimumPages} max="500" step="1" value={Number.isFinite(design.pageCount) ? design.pageCount : ''} onChange={(event) => { albumDraft.setAlbumPageCount(event.target.value); setAcknowledged(false); }} /></label><div className="album-editor__page-choices">{[...new Set([minimumPages, 2, 4, 8].filter((count) => count >= minimumPages))].map((count) => <button key={count} type="button" className={design.pageCount === count ? 'is-selected' : ''} onClick={() => { albumDraft.setAlbumPageCount(count); setAcknowledged(false); }}>{count === minimumPages ? `추천 ${count}페이지` : `${count}페이지`}</button>)}</div><p className="album-stage__muted">한 페이지에 최대 4장까지 배치하고 빈 칸을 둘 수 있어요. 실제 인쇄용 최소 페이지 규격은 아직 정해지지 않았으며, 현재 페이지 수는 편집용 설정이에요.</p>{error && <p className="album-stage__error" role="alert">{error}</p>}</section>
      {!photos.length && <SubtleButton onClick={() => navigate('/album/photos')}>앨범 사진 선택하기</SubtleButton>}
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

function PageNavigator({ number, total, onChange }) {
  return <div className="album-editor__navigator"><button type="button" disabled={number <= 1} onClick={() => onChange(number - 1)}>‹ 이전</button><strong>{number} / {total}페이지</strong><button type="button" disabled={number >= total} onClick={() => onChange(number + 1)}>다음 ›</button></div>;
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
  const needsArrange = design.size !== design.generatedSpec?.size || design.pageCount !== design.generatedSpec?.pageCount || coverage.missing.length > 0 || coverage.extra.length > 0 || coverage.duplicates.length > 0;
  const confirm = () => {
    const result = albumDraft.confirmAlbumLayout();
    if (result.error) { setError(result.error); return; }
    navigate('/album/design/cover');
  };
  return (
    <AlbumPage title="우리 가족의 사진첩이 완성되고 있어요" intro="자동 배치된 내지 페이지를 넘겨 보며 필요한 곳을 고쳐 주세요." onBack={() => navigate('/album/design/spec')} footer={<AlbumButton disabled={needsArrange} onClick={confirm}>앨범 구성 확정</AlbumButton>}>
      {needsArrange && <div className="album-editor__warning" role="alert">사진 목록이나 앨범 사양이 변경됐어요. 기존 편집은 유지 중이며, 새 설정을 적용하려면 자동 배치를 다시 실행해 주세요.<SubtleButton onClick={() => navigate('/album/design/spec')}>사양 설정으로 이동</SubtleButton></div>}
      <div className="album-editor__book"><AlbumPageCanvas page={page} draft={draft} /></div>
      <details className="album-editor__photo-details"><summary>이 페이지의 사진 정보</summary><div>{page.slots.filter((slot) => slot.photoId).map((slot) => { const photo = draft.photos.find((item) => item.id === slot.photoId); const info = draft.photoInfo[slot.photoId] || {}; const caption = getAlbumCaption(draft, slot.photoId); return <article key={slot.photoId}><strong>{info.title || photo?.name || '사진'}</strong><small>{[info.date, info.place, info.people].filter(Boolean).join(' · ') || '사진 정보 없음'} · {isRestorationRequested(draft, slot.photoId) ? 'AI 복원 요청 · 현재 원본 표시' : '원본 그대로 사용'}</small>{caption && <p>{caption}</p>}{draft.qrLinks[slot.photoId] && <small>목소리 QR 연결</small>}{draft.videoQrVideos[slot.photoId] && <small>동영상 QR 연결 예정</small>}</article>; })}{!page.slots.some((slot) => slot.photoId) && <p className="album-stage__muted">이 페이지는 비어 있어요.</p>}</div></details>
      <PageNavigator number={number} total={design.pages.length} onChange={setNumber} />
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

const COVER_STYLES = [
  { id: 'classic', label: '클래식', description: '따뜻한 종이와 명조 제목' },
  { id: 'modern', label: '모던', description: '정돈된 여백과 간결한 제목' },
  { id: 'vintage', label: '빈티지', description: '차분한 색과 사진 테두리' },
];

export function CoverPreview({ draft }) {
  const cover = draft.albumDesign.cover;
  const photo = getSelectedPhotos(draft).find((item) => item.id === cover.photoId);
  return <div className={`album-editor__cover is-${cover.style}`}><div className="album-editor__cover-inner"><span className="album-editor__cover-brand">RE · 사진첩</span><h2>{cover.title.trim() || '우리 가족의 사진첩'}</h2><div className="album-editor__cover-photo">{photo ? <AlbumPhotoVisual photo={photo} draft={draft} /> : <span>표지 사진을 골라 주세요</span>}</div><small>함께 남긴 우리의 이야기</small></div></div>;
}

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
  return <AlbumPage title="우리만의 앨범을 꾸며볼까요?" intro="표지 스타일과 제목, 사진을 골라 주세요." onBack={() => navigate('/album/design/preview')} footer={<AlbumButton disabled={!design.cover.title.trim() || !design.cover.photoId} onClick={complete}>표지 디자인 완료</AlbumButton>}>
    <CoverPreview draft={draft} />
    <section className="album-stage__section"><h2>표지 스타일</h2><div className="album-editor__cover-styles">{COVER_STYLES.map((style) => <button key={style.id} type="button" className={`is-${style.id}${design.cover.style === style.id ? ' is-selected' : ''}`} aria-pressed={design.cover.style === style.id} onClick={() => albumDraft.setAlbumCover('style', style.id)}><span className="album-editor__style-swatch" /><strong>{style.label}</strong><small>{style.description}</small></button>)}</div></section>
    <label className="album-stage__field">앨범 제목<input maxLength="60" value={design.cover.title} onChange={(event) => albumDraft.setAlbumCover('title', event.target.value)} placeholder="앨범 제목을 적어 주세요" /></label>
    <section className="album-stage__section"><h2>표지 사진</h2><PhotoGrid photos={photos} selectedIds={design.cover.photoId ? [design.cover.photoId] : []} onToggle={(id) => albumDraft.setAlbumCover('photoId', id)} /></section>
    <p className="album-flow__note">표지에도 사진별 최종 사용 버전을 표시해요. 표지 설정은 페이지 구성과 별도로 저장됩니다.</p>
    {error && <p className="album-stage__error" role="alert">{error}</p>}
  </AlbumPage>;
}

function DonePage() {
  const navigate = useNavigate();
  const draft = useAlbumDraft();
  const design = draft.albumDesign;
  if (!design.coverComplete) return <NoPages />;
  return <AlbumPage title="신청할 앨범 구성을 준비했어요" intro="편집 결과는 앱을 사용하는 동안 유지돼요. 새로고침하면 초기화됩니다." onBack={() => navigate('/album/design/cover')} footer={<AlbumButton onClick={() => navigate('/album/order/final')}>제작 내용 확인하기</AlbumButton>}>
    <CoverPreview draft={draft} />
    <div className="album-stage__summary"><span>{ALBUM_SIZES.find((size) => size.id === design.size)?.label} · 내지 {design.pageCount}페이지</span><strong>{getSelectedPhotos(draft).length}장</strong></div>
    <p className="album-flow__note">다음 화면에서 제작 내용을 확인하고 데모 신청을 진행할 수 있어요. 실제 제작 접수와 결제는 진행되지 않아요.</p>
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
