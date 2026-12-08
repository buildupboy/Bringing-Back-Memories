import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchAlbumEstimate, fetchAlbumRestore, setAlbumExpertRestore, startAlbumRestore } from '../../api/photo.api.js';
import { syncAlbum } from './albumSync.js';
import { applyRestoreState } from './albumRestored.js';
import { useNavigate } from './albumNavigate.js';
import { AlbumButton, AlbumPage, useAlbumConfirm } from './AlbumUI.jsx';
import { albumDraft, useAlbumDraft } from './albumDraft.js';
import { EmptyPhotos, PhotoGrid, PhotoImage, PhotoViewer, SubtleButton } from './AlbumStage2UI.jsx';
import { RESTORE_OPTIONS, getAlbumPhotos, getRestoreTargets, isRestorationRequested } from './albumRestoration.js';
import './AlbumRestorePage.css';

const PROCESS_NOTE = '선택한 사진은 AI로 복원했어요. 전문가 복원을 신청한 사진은 제작 신청 후 전문가가 한 번 더 보정해요.';

const START_ERRORS = {
  RESTORE_PAYMENT_REQUIRED: '이미 복원한 사진이에요. 다시 복원하려면 추가 요금이 필요해요.',
  RESTORE_NOT_CONFIGURED: 'AI 복원을 아직 사용할 수 없어요. 잠시 후 다시 시도해 주세요.',
  RESTORE_IN_PROGRESS: '이미 복원이 진행 중이에요. 끝난 뒤 다시 시도해 주세요.',
  UNSUPPORTED_IMAGE: 'JPG · PNG · WEBP 사진만 복원할 수 있어요.',
  TOO_MANY_REQUESTS: '복원 요청이 너무 많아요. 잠시 후 다시 시도해 주세요.',
};
const STATUS_LABEL = { requested: '대기 중', processing: '복원 중', completed: '복원 완료', failed: '복원 실패' };

function EmptySelection() {
  const navigate = useNavigate();
  return <AlbumPage title="복원 요청 사진이 없어요" intro="앨범에 담을 사진부터 선택해 주세요." onBack={() => navigate('/album/restore/select')}><SubtleButton onClick={() => navigate('/album/restore/select')}>복원 대상 선택하기</SubtleButton></AlbumPage>;
}

function RestoreSelect() {
  const navigate = useNavigate();
  const draft = useAlbumDraft();
  const photos = getAlbumPhotos(draft);
  const selected = draft.restoration.targetIds.filter((id) => photos.some((photo) => photo.id === id));
  const [preview, setPreview] = useState(null);
  const toggle = (id) => albumDraft.setRestoreTargets(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]);
  const skip = () => { albumDraft.skipRestoration(); navigate('/album/restore/done'); };
  return <AlbumPage title="AI 복원을 요청할 사진" intro="AI로 복원할 사진을 여러 장 선택해 주세요." onBack={() => navigate('/album/restore')} footer={<div className="album-restore__footer-actions"><AlbumButton disabled={!selected.length} onClick={() => navigate('/album/restore/options')}>선택한 {selected.length}장 · 옵션 선택</AlbumButton><SubtleButton disabled={!photos.length} onClick={skip}>복원 요청 없이 계속하기</SubtleButton></div>}>
    <div className="album-stage__summary"><span>앨범 수록 사진 {photos.length}장</span><strong>복원 후보 {selected.length}장</strong></div>
    {photos.length ? <><div className="album-stage__actions"><SubtleButton disabled={selected.length === photos.length} onClick={() => albumDraft.setRestoreTargets(photos.map((photo) => photo.id))}>전체 선택</SubtleButton><SubtleButton disabled={!selected.length} onClick={() => albumDraft.setRestoreTargets([])}>전체 해제</SubtleButton></div><PhotoGrid photos={photos} selectedIds={selected} onToggle={toggle} onPreview={setPreview} /></> : <EmptyPhotos title="앨범에 담을 사진이 없어요" description="먼저 앨범 수록 사진을 선택해 주세요." />}
    {!photos.length && <SubtleButton onClick={() => navigate('/album/photos')}>앨범 사진 선택하기</SubtleButton>}
    <PhotoViewer photo={preview} onClose={() => setPreview(null)} />
  </AlbumPage>;
}

function RestoreOptions() {
  const navigate = useNavigate();
  const draft = useAlbumDraft();
  const targets = getRestoreTargets(draft);
  if (!targets.length) return <EmptySelection />;
  return <AlbumPage title="AI 복원 요청 옵션" intro="복원을 희망하는 사진에 적용할 내용을 골라 주세요." onBack={() => navigate('/album/restore/select')} footer={<AlbumButton disabled={!draft.restoration.options.length} onClick={() => navigate('/album/restore/review')}>복원 요청 내용 확인하기</AlbumButton>}>
    <div className="album-stage__summary"><span>복원 후보</span><strong>{targets.length}장</strong></div>
    <div className="album-restore__strip">{targets.map((photo) => <div key={photo.id} className="album-restore__strip-item"><PhotoImage photo={photo} /><span>{draft.photoInfo[photo.id]?.title || photo.name}</span></div>)}</div>
    <section className="album-stage__section"><h2>요청할 보정 내용</h2><div className="album-restore__options">{RESTORE_OPTIONS.map((option) => <label key={option.id} className={`album-restore__option${draft.restoration.options.includes(option.id) ? ' is-selected' : ''}`}><input type="checkbox" checked={draft.restoration.options.includes(option.id)} onChange={(event) => albumDraft.setRestoreOption(option.id, event.target.checked)} /><span><strong>{option.title}</strong><small>{option.description}</small></span></label>)}</div></section>
    <p className="album-flow__note">선택한 옵션은 제작 신청 때 함께 전달돼요.</p>
  </AlbumPage>;
}

function RestoreExamples() {
  const navigate = useNavigate();
  return <AlbumPage title="복원 전후 사례" intro="복원된 결과가 어떤 모습인지 참고할 수 있는 공간이에요." onBack={() => navigate('/album/content')} footer={<AlbumButton onClick={() => navigate('/album/restore/select')}>AI 복원을 요청할 사진 선택하기</AlbumButton>}>
    <section className="album-stage__card"><h2>복원 사례 · 참고용</h2><p>다른 사진을 복원한 예시예요. AI가 복원하고, 원하면 전문가 복원도 신청할 수 있어요. 결과는 사진 상태에 따라 달라질 수 있어요.</p>
      {[['before.jpg', 'after.jpg'], ['before2.jpg', 'after2.jpg']].map(([before, after]) => <div key={before} className="album-restore__pair"><figure><img src={`/demo/restore/${before}`} alt="복원 전" /><figcaption>복원 전</figcaption></figure><figure><img src={`/demo/restore/${after}`} alt="복원 후" /><figcaption>복원 후</figcaption></figure></div>)}
    </section>
  </AlbumPage>;
}

function RestoreReview() {
  const navigate = useNavigate();
  const draft = useAlbumDraft();
  const targets = getRestoreTargets(draft);
  if (!targets.length) return <EmptySelection />;
  const options = RESTORE_OPTIONS.filter((option) => draft.restoration.options.includes(option.id));
  const start = () => { albumDraft.beginRestoreRun(); navigate('/album/restore/progress'); };
  return <AlbumPage title="복원 내용 확인" intro="선택한 사진을 AI로 복원해요. 나머지 사진은 원본 그대로 사용해요." onBack={() => navigate('/album/restore/options')} footer={<AlbumButton disabled={!options.length} onClick={start}>AI 복원 시작하기</AlbumButton>}>
    <section className="album-stage__section"><h2>선택한 옵션</h2><p className="album-stage__muted">{options.map((option) => option.title).join(' · ') || '옵션을 선택해 주세요.'}</p><SubtleButton onClick={() => navigate('/album/restore/options')}>옵션 수정하기</SubtleButton></section>
    <section className="album-stage__section"><h2>사진별 요청</h2><div className="album-restore__list">{targets.map((photo) => <article key={photo.id} className="album-restore__result-card album-stage__card"><div className="album-restore__result-row"><div className="album-restore__thumb"><PhotoImage photo={photo} /></div><div><strong>{draft.photoInfo[photo.id]?.title || photo.name}</strong><small>AI 복원 대상</small></div></div></article>)}</div><SubtleButton onClick={() => navigate('/album/restore/select')}>복원 대상 다시 선택하기</SubtleButton></section>
    <p className="album-flow__note">사진 한 장당 AI 복원은 1번 무료예요. 복원에 실패하면 무료로 다시 할 수 있고, 성공한 뒤 다시 복원하려면 추가 요금이 붙어요.</p>
  </AlbumPage>;
}

// 가운데 세로 바를 좌우로 끌어서 복원 전(왼쪽)과 복원 후(오른쪽)를 비교한다. 사진은 자르지 않고 전체가 보인다.
function BeforeAfter({ photo, afterUrl }) {
  const [position, setPosition] = useState(50);
  return <div className="album-compare" style={{ '--pos': `${position}%` }}>
    <div className="album-compare__before"><PhotoImage photo={photo} /></div>
    <div className="album-compare__after"><img src={afterUrl} alt="복원 후" draggable="false" /></div>
    <span className="album-compare__label is-before">복원 전</span>
    <span className="album-compare__label is-after">복원 후</span>
    <div className="album-compare__bar" aria-hidden="true"><span className="album-compare__handle">‹ ›</span></div>
    <input className="album-compare__range" type="range" min="0" max="100" step="0.5" value={position} onChange={(event) => setPosition(Number(event.target.value))} aria-label="복원 전후 비교: 바를 좌우로 움직여 보세요" />
  </div>;
}

// 사진을 서버에 저장한 뒤 AI 복원을 돌리고, 결과(전후 사진)를 보여 준다. 끝나면 전문가 복원도 할지 묻는다.
function RestoreProgress() {
  const navigate = useNavigate();
  const draft = useAlbumDraft();
  const targets = getRestoreTargets(draft);
  const projectId = draft.serverProjectId;
  const [state, setState] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmElement, askConfirm] = useAlbumConfirm();
  const started = useRef(false);

  const refresh = useCallback(async (id) => {
    try { const next = await fetchAlbumRestore(id); applyRestoreState(id, next); albumDraft.setRestoreRetryCount(next.extraAttempts ?? 0); setState(next); } catch { /* 다음 조회에서 다시 가져온다. */ }
  }, []);

  const run = useCallback(async (photoIds, { paid = false } = {}) => {
    setError('');
    setBusy(true);
    try {
      const picked = photoIds.map((photoId) => albumDraft.snapshot().photos.find((photo) => photo.id === photoId)).filter(Boolean);
      const saved = await syncAlbum();
      if (saved?.skipped === 'login') { setError('로그인이 필요해요. 로그인한 뒤 다시 시도해 주세요.'); return; }
      const current = albumDraft.snapshot();
      const id = saved?.projectId ?? current.serverProjectId;
      const serverIds = photoIds.map((photoId) => current.photos.find((photo) => photo.id === photoId)?.serverId).filter(Boolean);
      if (!id || !serverIds.length) {
        const names = (saved?.failed ?? []).filter((name) => picked.some((photo) => photo.name === name));
        setError(names.length ? `사진을 서버에 올리지 못했어요: ${names.join(', ')}` : '사진을 서버에 저장하지 못했어요. 서버 연결을 확인해 주세요.');
        return;
      }
      await startAlbumRestore(id, { photoIds: serverIds, options: current.restoration.options, paidRetry: paid });
      await refresh(id);
    } catch (caught) {
      setError(START_ERRORS[caught.code] || caught.message || '복원을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.');
    } finally { setBusy(false); }
  }, [refresh]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (draft.restoration.runRequested) { albumDraft.endRestoreRun(); run(targets.map((photo) => photo.id)); }
    else if (projectId) refresh(projectId);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- 화면에 들어올 때 한 번만

  const active = Boolean(state?.active);
  useEffect(() => {
    if (!projectId || !active) return undefined;
    const timer = setInterval(() => refresh(projectId), 3000);
    return () => clearInterval(timer);
  }, [projectId, active, refresh]);

  const expertPrice = useQuery({ queryKey: ['album-restore-prices'], queryFn: () => fetchAlbumEstimate({ expertCount: 1, retryCount: 1 }), staleTime: 300_000 });
  const unitPrice = expertPrice.data?.items.find((item) => item.key === 'expert')?.amount;
  const retryPrice = expertPrice.data?.items.find((item) => item.key === 'retry')?.amount;
  const priceText = typeof retryPrice === 'number' && retryPrice > 0 ? `${retryPrice.toLocaleString('ko-KR')}원` : '추가 요금';

  if (!targets.length) return <EmptySelection />;
  const itemOf = (photo) => state?.items.find((item) => item.photoId === photo.serverId);
  const completed = targets.filter((photo) => itemOf(photo)?.status === 'completed').length;
  const working = busy || active;
  const finished = !working && completed > 0;
  const nothingStarted = !working && !targets.some((photo) => itemOf(photo));

  const answer = async (expert) => {
    setSaving(true);
    setError('');
    try {
      await setAlbumExpertRestore(projectId, expert);
      albumDraft.setRestoreExpert(expert);
      if (albumDraft.confirmRestoration()) navigate('/album/restore/done');
    } catch (caught) { setError(caught.message || '선택을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.'); }
    finally { setSaving(false); }
  };

  const footer = finished
    ? <div className="album-restore__footer-actions"><AlbumButton disabled={saving} onClick={() => answer(true)}>네, 전문가 복원도 진행할게요</AlbumButton><SubtleButton disabled={saving} onClick={() => answer(false)}>아니요, AI 복원만 할게요</SubtleButton></div>
    : null;
  return <AlbumPage title={working ? '사진을 복원하고 있어요' : 'AI 복원 결과'} intro={working ? '사진 수에 따라 몇 분 걸릴 수 있어요. 이 화면을 열어 두세요.' : '복원된 사진을 확인해 보세요.'} onBack={() => navigate('/album/restore/review')} footer={footer}>
    <div className="album-restore__progress-card album-stage__card"><div><strong>복원 진행</strong><span>{completed} / {targets.length}장</span></div><progress max={targets.length} value={completed} /></div>
    {error && <p className="album-stage__error" role="alert">{error}</p>}
    {nothingStarted && <SubtleButton onClick={() => run(targets.map((photo) => photo.id))}>AI 복원 시작하기</SubtleButton>}
    <div className="album-restore__list">{targets.map((photo) => {
      const item = itemOf(photo);
      const remaining = item?.remainingAttempts ?? 0;
      const idle = !working && item && (item.status === 'completed' || item.status === 'failed');
      const freeRetry = idle && remaining > 0; // 실패했거나, 이미 추가 요금을 낸 횟수가 남은 경우
      const paidRetry = idle && remaining === 0; // 성공해서 횟수를 다 쓴 경우: 다시 복원하면 추가 요금
      const askPaid = () => askConfirm({ title: '다시 복원할까요?', description: `이미 복원한 사진이에요. 다시 복원하면 ${priceText}이 주문 금액에 추가돼요. 새 결과가 마음에 들지 않아도 요금은 돌려받을 수 없어요.`, confirmLabel: `${priceText} 내고 다시 복원`, onConfirm: () => run([photo.id], { paid: true }) });
      return <article key={photo.id} className="album-restore__result-card album-stage__card">
        <div className="album-restore__result-row"><strong className="album-restore__photo-title">{draft.photoInfo[photo.id]?.title || photo.name}</strong>{item && <span className={`album-restore__status is-${item.status}`}>{STATUS_LABEL[item.status]}</span>}</div>
        {item?.restoredUrl
          ? <BeforeAfter photo={photo} afterUrl={item.restoredUrl} />
          : <div className="album-compare__single"><PhotoImage photo={photo} /><small>{item?.status === 'failed' ? '복원에 실패했어요' : '복원 중…'}</small></div>}
        {idle && <div className="album-stage__actions">
          {item.status === 'failed' && <small className="album-stage__muted">복원에 실패했어요. 무료로 다시 할 수 있어요.</small>}
          {freeRetry && <SubtleButton onClick={() => run([photo.id])}>{item.status === 'failed' ? '다시 복원하기' : '다시 복원하기 (이미 결제한 횟수)'}</SubtleButton>}
          {paidRetry && <SubtleButton onClick={askPaid}>다시 복원하기 · {priceText}</SubtleButton>}
        </div>}
      </article>;
    })}</div>
    {confirmElement}
    {finished && <section className="album-stage__section"><h2>이 사진들을 전문가 복원도 진행할까요?</h2><p className="album-stage__muted">{typeof unitPrice === 'number' && unitPrice > 0 ? `전문가가 사진을 직접 한 번 더 다듬어요. 사진당 ${unitPrice.toLocaleString('ko-KR')}원이 추가돼요.` : '전문가가 사진을 직접 한 번 더 다듬어요. 사진당 추가 요금이 있어요.'} 신청하면 제작 신청 때 함께 접수돼요.</p></section>}
  </AlbumPage>;
}

function RestoreDone() {
  const navigate = useNavigate();
  const draft = useAlbumDraft();
  const rest = draft.restoration;
  if (!rest.confirmed) return <EmptySelection />;
  const photos = getAlbumPhotos(draft);
  const requested = photos.filter((photo) => isRestorationRequested(draft, photo.id)).length;
  return <AlbumPage title="사진 복원을 마쳤어요" intro="복원 내용을 정리했어요." onBack={() => navigate(rest.skipped ? '/album/restore/select' : '/album/restore/progress')} footer={<AlbumButton onClick={() => navigate('/album/design/spec')}>앨범 구성 시작하기</AlbumButton>}>
    <div className="album-restore__done-summary album-stage__card"><strong>앨범 수록 사진 {photos.length}장</strong><p>AI 복원 {requested}장 · 원본 그대로 사용 {photos.length - requested}장</p>{requested > 0 && <p>전문가 복원 {rest.expert ? `${requested}장 신청` : '신청 안 함'}</p>}</div>
    <p className="album-flow__note">{requested ? PROCESS_NOTE : '복원 없이 원본 사진 그대로 앨범을 만들어요.'}</p>
    <SubtleButton onClick={() => navigate('/album/restore/select')}>복원 대상 다시 보기</SubtleButton>
  </AlbumPage>;
}

export default function AlbumRestorePage({ step = 'examples' }) {
  if (step === 'select') return <RestoreSelect />;
  if (step === 'options') return <RestoreOptions />;
  if (step === 'examples') return <RestoreExamples />;
  if (step === 'review') return <RestoreReview />;
  if (step === 'progress') return <RestoreProgress />;
  if (step === 'done') return <RestoreDone />;
  return <RestoreSelect />;
}
