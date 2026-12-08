import { useState } from 'react';
import { useNavigate } from './albumNavigate.js';
import { AlbumButton, AlbumPage, showAlbumToast } from './AlbumUI.jsx';
import { syncAlbum } from './albumSync.js';
import { useAlbumDraft } from './albumDraft.js';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { fetchAlbumEstimate } from '../../api/photo.api.js';
import { getAlbumOrderSummary } from './albumOrder.js';
import { SubtleButton } from './AlbumStage2UI.jsx';
import { CoverPreview } from './AlbumDesignPage.jsx';
import AlbumPageCanvas from './AlbumPageCanvas.jsx';
import './AlbumOrderPage.css';
import { useAddToCart } from '../cart/useAddToCart.js'; // 장바구니: 결제 전 책 담기

function useOrderData() {
  const draft = useAlbumDraft();
  const summary = getAlbumOrderSummary(draft);
  return { draft, summary };
}

function StageGate({ title, message, to = '/album/design/done', action = '앨범 구성으로 돌아가기' }) {
  const navigate = useNavigate();
  return <AlbumPage title={title} intro={message} onBack={() => navigate(to)}><SubtleButton onClick={() => navigate(to)}>{action}</SubtleButton></AlbumPage>;
}

function DetailList({ rows }) {
  return <dl className="album-order__details">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}

function AlbumSummary({ draft, summary, cover = false }) {
  return <section className="album-order__section"><h2>앨범 기본 정보</h2>{cover && <CoverPreview draft={draft} />}<DetailList rows={[
    ['앨범 제목', summary.title], ['제작 방식', summary.mode], ['앨범 크기', summary.size],
    ['내지 페이지', `${summary.pageCount}페이지`], ['내지 종이 질감', summary.paper], ['수록 사진', `${summary.photoCount}장`], ['표지 디자인', summary.coverStyle],
    ['표지 사진', summary.coverPhoto?.name || '미선택'], ['실물 사진 보내기', summary.mailRequest],
  ]} /></section>;
}

function FeatureSummary({ summary }) {
  return <section className="album-order__section"><h2>추가 기능</h2><DetailList rows={[
    ['AI 복원', `${summary.restoreRequestCount}장`],
    ['전문가 복원', summary.expertRestoreCount ? `${summary.expertRestoreCount}장 신청` : '신청 안 함'],
    ['목소리 QR', `${summary.voiceCount}건 연결`],
    ['동영상 QR', `${summary.videoQrCount}건 연결`],
  ]} /><p className="album-order__hint">전문가 복원을 신청한 사진은 제작 신청 후 전문가가 한 번 더 보정해요. QR 코드는 인쇄 단계에서 만들어 사진첩에 넣어요.</p></section>;
}

// 쪽수·용지·복원·QR 요금은 서버가 요금표(DB)로 계산해 보내 준다. 청구 금액은 장바구니에서 서버가 저장된 구성으로 다시 계산한다.
function EstimateSummary({ query }) {
  const estimate = query.data;
  return <section className="album-order__section"><h2>예상 견적</h2>
    {!estimate && <p className="album-order__hint">{query.isError ? '견적을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.' : '견적을 계산하는 중이에요.'}</p>}
    {estimate && <>
      <dl className="album-order__estimate">{estimate.items.map((item) => <div key={item.key}><dt><strong>{item.label}</strong>{item.detail && <small>{item.detail}</small>}</dt><dd>{item.amount > 0 ? `${item.amount.toLocaleString('ko-KR')}원` : '포함'}</dd></div>)}</dl>
      <div className="album-order__total"><span>예상 총금액</span><strong>{estimate.subtotal.toLocaleString('ko-KR')}원</strong></div>
      <p className="album-order__hint">배송비는 장바구니에서 확인해요. 전문가 검수 후 추가 보정이 필요하면 사진을 확인한 뒤 따로 안내해 드려요.</p>
    </>}
  </section>;
}

function FooterActions({ previous, next, nextLabel, disabled = false }) {
  return <div className="album-order__footer-actions"><SubtleButton onClick={previous}>이전으로</SubtleButton><AlbumButton onClick={next} disabled={disabled}>{nextLabel}</AlbumButton></div>;
}

function EstimatePage() {
  const navigate = useNavigate();
  const { draft, summary } = useOrderData();
  const spec = { pageCount: draft.albumDesign.pageCount, paper: draft.albumDesign.paper, restoreCount: summary.restoreRequestCount, expertCount: summary.expertRestoreCount, retryCount: summary.restoreRetryCount, voiceCount: summary.voiceCount, videoCount: summary.videoQrCount };
  const estimate = useQuery({ queryKey: ['album-estimate', spec], queryFn: () => fetchAlbumEstimate(spec), placeholderData: keepPreviousData, staleTime: 30_000 });
  const cart = useAddToCart();
  const [busy, setBusy] = useState(false);
  if (!draft.albumDesign.coverComplete) return <StageGate title="앨범 구성을 먼저 완료해 주세요" message="표지 디자인까지 마치면 예상 견적을 볼 수 있어요." />;
  // 사진·녹음·복원 요청을 서버에 저장한 뒤 장바구니에 담는다. 배송지와 결제는 장바구니에서 이어진다.
  const addToCart = async () => {
    setBusy(true);
    const saved = await syncAlbum();
    setBusy(false);
    if (saved?.failed?.includes('앨범 구성')) { showAlbumToast('앨범 구성을 저장하지 못해 금액을 정할 수 없어요. 잠시 후 다시 시도해 주세요.'); return; } // 쪽수·용지 요금이 빠진 채로 담지 않는다.
    if (saved?.failed?.length) showAlbumToast('일부 사진을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.');
    const projectId = saved?.projectId ?? draft.serverProjectId;
    if (!projectId) { showAlbumToast('사진첩을 서버에 저장하지 못했어요. 로그인과 연결을 확인해 주세요.'); return; }
    cart.add({ projectId });
  };
  const pending = busy || cart.pending;
  return <AlbumPage title="우리 가족 사진첩의 예상 견적" intro="현재 구성의 예상 금액이에요. 배송지와 배송비를 포함한 최종 금액은 장바구니에서 확인할 수 있어요." onBack={() => navigate('/album/order/final')} footer={<FooterActions previous={() => navigate('/album/order/final')} next={addToCart} nextLabel={pending ? '처리 중…' : '제작 신청하기'} disabled={pending} />}>
    <AlbumSummary draft={draft} summary={summary} cover />
    <FeatureSummary summary={summary} />
    <EstimateSummary query={estimate} />
    {cart.error && <p className="album-stage__error" role="alert">{cart.error}</p>}
  </AlbumPage>;
}

function FinalPage() {
  const navigate = useNavigate();
  const { draft, summary } = useOrderData();
  const pages = draft.albumDesign.pages;
  const [selectedNumber, setSelectedNumber] = useState(1);
  if (!draft.albumDesign.coverComplete) return <StageGate title="앨범 구성을 다시 확인해 주세요" message="앨범이 변경됐어요. 페이지 구성과 표지를 다시 확정한 뒤 돌아와 주세요." />;
  const selectedPage = pages[Math.min(selectedNumber, pages.length) - 1];
  return <AlbumPage title="제작할 사진첩을 확인해 주세요" intro="페이지와 추가 기능을 살펴보고, 필요한 곳을 수정할 수 있어요." onBack={() => navigate('/album/design/done')} footer={<AlbumButton onClick={() => navigate('/album/order/estimate')}>예상 견적 확인하기</AlbumButton>}>
    <AlbumSummary draft={draft} summary={summary} cover />
    <section className="album-order__section"><div className="album-order__section-heading"><h2>페이지 구성</h2><SubtleButton onClick={() => navigate(`/album/design/edit?page=${selectedPage?.number || 1}`)}>이 페이지 편집</SubtleButton></div>{selectedPage && <div className="album-editor__book"><AlbumPageCanvas page={selectedPage} draft={draft} /></div>}<p className="album-order__hint">선택한 내지 {selectedPage?.number || 1} / {pages.length}페이지</p><div className="album-order__page-list" aria-label="전체 페이지">{pages.map((page) => <button key={page.number} type="button" className={page.number === selectedPage?.number ? 'is-selected' : ''} onClick={() => setSelectedNumber(page.number)}><AlbumPageCanvas page={page} draft={draft} compact /><strong>{page.number}페이지</strong></button>)}</div></section>
    <section className="album-order__section"><h2>제작 내용 수정</h2><div className="album-order__edit-list"><SubtleButton onClick={() => navigate('/album/design/spec')}>앨범 사양 수정</SubtleButton><SubtleButton onClick={() => navigate(`/album/design/edit?page=${selectedPage?.number || 1}`)}>페이지 구성 수정</SubtleButton><SubtleButton onClick={() => navigate('/album/design/cover')}>표지 디자인 수정</SubtleButton><SubtleButton onClick={() => navigate('/album/content')}>목소리 QR·동영상 QR 설정 수정</SubtleButton></div><p className="album-order__hint">수정한 뒤 앨범 구성과 표지를 다시 확정하면 이 화면에 최신 내용이 반영돼요.</p></section>
    <FeatureSummary summary={summary} />
  </AlbumPage>;
}

export default function AlbumOrderPage({ step = 'estimate' }) {
  if (step === 'final') return <FinalPage />;
  return <EstimatePage />;
}
