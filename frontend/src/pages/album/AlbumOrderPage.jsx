import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlbumButton, AlbumPage, showAlbumToast } from './AlbumUI.jsx';
import { syncAlbum } from './albumSync.js';
import { albumDraft, isAlbumApplicationCurrent, useAlbumDraft } from './albumDraft.js';
import { getAlbumEstimate, getAlbumOrderSummary, validateAlbumApplication } from './albumOrder.js';
import { SubtleButton } from './AlbumStage2UI.jsx';
import { CoverPreview } from './AlbumDesignPage.jsx';
import AlbumPageCanvas from './AlbumPageCanvas.jsx';
import './AlbumOrderPage.css';

function useOrderData() {
  const draft = useAlbumDraft();
  const summary = getAlbumOrderSummary(draft);
  return { draft, summary, estimate: getAlbumEstimate(summary) };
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
    ['내지 페이지', `${summary.pageCount}페이지`], ['수록 사진', `${summary.photoCount}장`], ['표지 디자인', summary.coverStyle],
    ['표지 사진', summary.coverPhoto?.name || '미선택'], ['실물 사진 보내기', summary.mailRequest],
  ]} /></section>;
}

function FeatureSummary({ summary }) {
  return <section className="album-order__section"><h2>추가 기능</h2><DetailList rows={[
    ['AI 복원 요청', `${summary.restoreRequestCount}장 · 제작 신청 후 검토`],
    ['목소리 QR', `${summary.voiceCount}건 연결`],
    ['동영상 QR', `${summary.videoQrCount}건 연결 예정`],
  ]} /><p className="album-order__hint">현재 앨범에는 원본 사진을 사용해요. 실제 제작 신청 후에는 AI 복원과 전문가 검수를 거쳐 필요할 때 추가 보정합니다. 인쇄용 QR 코드도 아직 생성되지 않았어요.</p></section>;
}

function EstimateSummary({ estimate, compact = false }) {
  return <section className="album-order__section"><h2>예상 견적</h2><dl className="album-order__estimate">{estimate.items.map((item) => <div key={item.key}><dt><strong>{item.label}</strong>{!compact && <small>{item.detail}</small>}</dt><dd>{item.amount === null ? item.status : `${item.amount.toLocaleString('ko-KR')}원`}</dd></div>)}</dl><div className="album-order__total"><span>예상 총금액</span><strong>{estimate.total === null ? '추후 안내' : `${estimate.total.toLocaleString('ko-KR')}원`}</strong></div><p className="album-order__hint">요금 미정 항목 {estimate.unknownItems.length}개가 있어 총액을 확정할 수 없어요. 상품 목록의 시작가는 현재 앨범 사양의 견적 금액이 아닙니다. 전문가 검수 후 수작업 추가 보정이 필요하면 비용을 별도 확인할 수 있어요. 실제 결제는 진행되지 않아요.</p></section>;
}

function FooterActions({ previous, next, nextLabel }) {
  return <div className="album-order__footer-actions"><SubtleButton onClick={previous}>이전으로</SubtleButton><AlbumButton onClick={next}>{nextLabel}</AlbumButton></div>;
}

function EstimatePage() {
  const navigate = useNavigate();
  const { draft, summary, estimate } = useOrderData();
  if (!draft.albumDesign.coverComplete) return <StageGate title="앨범 구성을 먼저 완료해 주세요" message="표지 디자인까지 마치면 예상 견적을 볼 수 있어요." />;
  return <AlbumPage title="우리 가족 사진첩의 예상 견적" intro="현재 구성에 필요한 항목을 확인해 주세요. 요금은 아직 확정되지 않았어요." onBack={() => navigate('/album/order/final')} footer={<FooterActions previous={() => navigate('/album/order/final')} next={() => navigate('/album/order/form')} nextLabel="제작 신청하기" />}>
    <AlbumSummary draft={draft} summary={summary} cover />
    <FeatureSummary summary={summary} />
    <EstimateSummary estimate={estimate} />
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

function FormField({ field, label, value, onChange, error, type = 'text', maxLength, placeholder, autoComplete }) {
  return <label className="album-order__field"><span>{label} <em>필수</em></span><input type={type} value={value} onChange={(event) => onChange(field, event.target.value)} maxLength={maxLength} placeholder={placeholder} autoComplete={autoComplete} aria-invalid={!!error} aria-describedby={error ? `${field}-error` : undefined} />{error && <small id={`${field}-error`} role="alert">{error}</small>}</label>;
}

function ApplicationFormPage() {
  const navigate = useNavigate();
  const { draft, summary, estimate } = useOrderData();
  const values = draft.application.values;
  const [errors, setErrors] = useState({});
  const [generalError, setGeneralError] = useState('');
  if (!draft.albumDesign.coverComplete) return <StageGate title="앨범 구성을 다시 확인해 주세요" message="앨범이 변경됐어요. 페이지 구성과 표지를 다시 확정해 주세요." />;
  const update = (field, value) => {
    albumDraft.setApplicationField(field, value);
    setErrors((current) => ({ ...current, [field]: undefined }));
    setGeneralError('');
  };
  const continueToReview = (event) => {
    event.preventDefault();
    const nextErrors = validateAlbumApplication(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    const result = albumDraft.beginApplicationReview();
    if (result.error) { setGeneralError(result.error); return; }
    if (result.errors) { setErrors(result.errors); return; }
    navigate('/album/order/review');
  };
  return <AlbumPage title="사진첩 제작 신청" intro="데모 신청 정보를 입력해 주세요. 외부로 전송되지 않아요." onBack={() => navigate('/album/order/estimate')} footer={<AlbumButton type="submit" form="album-order-form">신청 내용 확인하기</AlbumButton>}>
    <form id="album-order-form" className="album-order__form" onSubmit={continueToReview} noValidate>
      <section className="album-order__section"><h2>신청자 정보</h2><FormField field="applicantName" label="신청자 이름" value={values.applicantName} onChange={update} error={errors.applicantName} maxLength={40} autoComplete="name" placeholder="이름을 입력해 주세요" /><FormField field="applicantPhone" label="연락처" value={values.applicantPhone} onChange={update} error={errors.applicantPhone} type="tel" maxLength={15} autoComplete="tel" placeholder="010-1234-5678" /></section>
      <section className="album-order__section"><h2>배송 정보</h2><FormField field="recipientName" label="받는 사람 이름" value={values.recipientName} onChange={update} error={errors.recipientName} maxLength={40} autoComplete="shipping name" placeholder="이름을 입력해 주세요" /><FormField field="recipientPhone" label="받는 사람 연락처" value={values.recipientPhone} onChange={update} error={errors.recipientPhone} type="tel" maxLength={15} autoComplete="shipping tel" placeholder="010-1234-5678" /><FormField field="postcode" label="우편번호" value={values.postcode} onChange={update} error={errors.postcode} maxLength={5} autoComplete="shipping postal-code" placeholder="우편번호 5자리" /><FormField field="address" label="배송 주소" value={values.address} onChange={update} error={errors.address} maxLength={150} autoComplete="shipping street-address" placeholder="도로명 주소를 직접 입력해 주세요" /><FormField field="addressDetail" label="상세 주소" value={values.addressDetail} onChange={update} error={errors.addressDetail} maxLength={100} autoComplete="shipping address-line2" placeholder="동·호수 등 상세 주소" /><p className="album-order__hint">우편번호 검색은 아직 연결되지 않았어요. 데모에서는 직접 입력해 주세요.</p><label className="album-order__field"><span>배송 요청사항 <small>선택</small></span><textarea maxLength={300} value={values.deliveryNote} onChange={(event) => update('deliveryNote', event.target.value)} placeholder="배송 시 전달할 내용을 적어 주세요" /></label></section>
      <section className="album-order__section"><h2>제작 요청사항</h2><label className="album-order__field"><span>추가로 전할 내용 <small>선택</small></span><textarea maxLength={500} value={values.productionNote} onChange={(event) => update('productionNote', event.target.value)} placeholder="사진첩 제작에 관해 전할 내용을 적어 주세요" /></label></section>
      <section className="album-order__section"><h2>데모 안내 및 확인</h2><p className="album-order__hint">실제 개인정보 처리방침과 제작 약관은 아직 정해지지 않았어요. 입력한 이름·연락처·주소는 현재 앱의 데모 화면에서만 사용되며 서버로 전송하거나 영구 저장하지 않습니다. 새로고침하면 사라질 수 있어요.</p><label className="album-order__check"><input type="checkbox" checked={values.demoNoticeAccepted} onChange={(event) => update('demoNoticeAccepted', event.target.checked)} /><span>데모용 개인정보 사용 안내를 확인하고 동의합니다. (필수)</span></label>{errors.demoNoticeAccepted && <small className="album-order__error" role="alert">{errors.demoNoticeAccepted}</small>}<div className="album-order__mini-summary"><strong>{summary.title}</strong><span>{summary.size} · 내지 {summary.pageCount}페이지 · 사진 {summary.photoCount}장</span><span>예상 총금액 {estimate.total === null ? '추후 안내' : `${estimate.total.toLocaleString('ko-KR')}원`}</span></div><label className="album-order__check"><input type="checkbox" checked={values.costReviewed} onChange={(event) => update('costReviewed', event.target.checked)} /><span>제작 내용과 요금 미정 안내를 확인했습니다. (필수)</span></label>{errors.costReviewed && <small className="album-order__error" role="alert">{errors.costReviewed}</small>}</section>
    </form>
    {generalError && <p className="album-stage__error" role="alert">{generalError}</p>}
  </AlbumPage>;
}

function maskPhone(phone) {
  const digits = phone.replace(/\D/g, '');
  return `${digits.startsWith('02') ? '02' : digits.slice(0, 3)}-••••-${digits.slice(-4)}`;
}

function ApplicationReviewPage() {
  const navigate = useNavigate();
  const { draft, summary, estimate } = useOrderData();
  const [error, setError] = useState('');
  if (!isAlbumApplicationCurrent(draft)) return <StageGate title="신청 내용을 다시 확인해 주세요" message="제작 내용이나 입력 정보가 바뀌었어요. 신청 정보 화면에서 다시 확인해 주세요." to="/album/order/form" action="신청 정보로 돌아가기" />;
  const values = draft.application.values;
  const submit = () => {
    const result = albumDraft.submitApplicationDemo();
    if (result.error) { setError(result.error); return; }
    syncAlbum().then((saved) => { if (saved?.failed?.length) showAlbumToast('일부 파일을 서버에 저장하지 못했어요. 이 기기에는 보관돼 있어요.'); });
    navigate('/album/order/done');
  };
  return <AlbumPage title="신청 내용을 확인해 주세요" intro="실제 접수·결제 없이 데모 완료 화면으로 이동합니다." onBack={() => navigate('/album/order/form')} footer={<div className="album-order__footer-actions"><SubtleButton onClick={() => navigate('/album/order/form')}>수정하기</SubtleButton><AlbumButton disabled={draft.application.submitted} onClick={submit}>제작 신청 완료하기</AlbumButton></div>}>
    <section className="album-order__section"><h2>신청자 및 배송 정보</h2><DetailList rows={[
      ['신청자', values.applicantName], ['신청자 연락처', maskPhone(values.applicantPhone)],
      ['받는 사람', values.recipientName], ['받는 사람 연락처', maskPhone(values.recipientPhone)],
      ['배송지', `${values.postcode} · ${values.address} ${values.addressDetail}`],
      ...(values.deliveryNote ? [['배송 요청', values.deliveryNote]] : []),
      ...(values.productionNote ? [['제작 요청', values.productionNote]] : []),
    ]} /><p className="album-order__hint">연락처는 일부만 표시해요. 입력값을 고치려면 ‘수정하기’를 눌러 주세요.</p></section>
    <AlbumSummary draft={draft} summary={summary} />
    <FeatureSummary summary={summary} />
    <EstimateSummary estimate={estimate} compact />
    <p className="album-flow__note">이 버튼은 데모 단계만 완료합니다. 실제 접수나 결제는 진행되지 않으며 주문번호와 배송 일정도 생성되지 않아요. 실제 서비스에서는 신청 후 사진 자료 확인, AI 복원과 전문가 검수, 필요시 추가 보정을 거쳐 최종 인쇄 시안을 안내해요.</p>
    {error && <p className="album-stage__error" role="alert">{error}</p>}
  </AlbumPage>;
}

function ApplicationDonePage() {
  const navigate = useNavigate();
  const { draft, summary } = useOrderData();
  if (!draft.application.submitted || !isAlbumApplicationCurrent(draft)) return <StageGate title="신청 내용을 먼저 확인해 주세요" message="현재 신청 정보와 앨범 구성을 확인한 뒤 데모를 완료할 수 있어요." to="/album/order/form" action="신청 정보로 이동" />;
  return <AlbumPage title="사진첩 제작 신청 준비가 완료됐어요" intro="우리의 추억을 한 권으로 만들 준비를 마쳤어요." onBack={() => navigate('/album/order/review')} footer={<div className="album-order__footer-actions"><SubtleButton onClick={() => navigate('/album/order/final')}>제작 내용 다시 보기</SubtleButton><AlbumButton onClick={() => navigate('/')}>홈으로 돌아가기</AlbumButton></div>}>
    <p className="album-flow__notice">현재는 데모 화면으로, 실제 제작 신청이 접수되거나 결제가 진행되지는 않았습니다.</p>
    <CoverPreview draft={draft} />
    <div className="album-order__completion"><strong>{summary.title}</strong><span>{summary.size} · 내지 {summary.pageCount}페이지 · 사진 {summary.photoCount}장</span><span>복원 요청 {summary.restoreRequestCount}장 · 목소리 QR {summary.voiceCount}건 · 동영상 QR {summary.videoQrCount}건</span></div>
    <p className="album-order__hint">실제 서비스에서는 신청 후 사진 자료를 확인하고 AI 복원·전문가 검수와 필요한 추가 보정을 거쳐 최종 앨범 시안을 안내해요. 고객 확인 후 인쇄와 배송이 진행됩니다. 현재는 이 과정이 실행되지 않으며 입력 정보는 새로고침하면 사라질 수 있어요.</p>
  </AlbumPage>;
}

export default function AlbumOrderPage({ step = 'estimate' }) {
  if (step === 'final') return <FinalPage />;
  if (step === 'form') return <ApplicationFormPage />;
  if (step === 'review') return <ApplicationReviewPage />;
  if (step === 'done') return <ApplicationDonePage />;
  return <EstimatePage />;
}
