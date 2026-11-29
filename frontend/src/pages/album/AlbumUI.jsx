import { useEffect, useState, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
import { markBackNavigation, useNavigate } from './albumNavigate.js';
import { albumDraft, useAlbumDraft } from './albumDraft.js';
import { useAlbumSession } from './albumSession.js';
import './AlbumFlow.css';

export const ALBUM_STAGES = [
  { label: '사진 모으기', prefixes: ['/album/collect', '/album/upload', '/album/mail', '/album/shared', '/album/duplicates', '/album/photos', '/album/recurring'] },
  { label: '추억 담기', prefixes: ['/album/content', '/album/questions', '/album/voice', '/album/qr', '/album/video-qr'] },
  { label: '사진 복원', prefixes: ['/album/restore'] },
  { label: '앨범 꾸미기', prefixes: ['/album/design'] },
  { label: '제작 신청', prefixes: ['/album/order'] },
];

// 앞 단계를 마치지 않고 주소로 바로 들어온 경우를 막는다. 막힌 화면은 어디로 가면 되는지 알려 준다.
const startsWith = (pathname, prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`);
export function getAlbumGate(pathname, draft, loggedIn = true, resumePath = pathname) {
  // 사진첩 제작 단계는 로그인해야 쓸 수 있다. (누가 만든 사진첩인지 DB 에 저장되어야 하기 때문)
  if (getAlbumStage(pathname) && !loggedIn) return { title: '로그인이 필요해요', message: '로그인하면 만든 사진첩이 내 계정에 저장돼요.', to: '/my/login', state: { from: resumePath }, action: '로그인하기' };
  const needsPhotos = ['/album/content', '/album/voice', '/album/qr', '/album/video-qr', '/album/restore', '/album/design'].some((prefix) => startsWith(pathname, prefix));
  if (needsPhotos && !draft.selectionComplete) return { title: '앨범에 담을 사진을 먼저 골라 주세요', message: '사진을 고르고 선택을 마치면 이 단계로 올 수 있어요.', to: '/album/photos', action: '사진 고르러 가기' };
  if (startsWith(pathname, '/album/design') && !draft.restoration.confirmed) return { title: '사진 복원 요청을 먼저 정리해 주세요', message: '복원할 사진을 고르거나 건너뛰면 앨범 꾸미기를 시작할 수 있어요.', to: '/album/restore', action: '복원 단계로 가기' };
  return null;
}

export function getAlbumStage(pathname) {
  const index = ALBUM_STAGES.findIndex((stage) => stage.prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)));
  return index < 0 ? null : { index, total: ALBUM_STAGES.length, label: ALBUM_STAGES[index].label };
}

const visitedAlbumEntries = new Map();


// ── 토스트: 어느 화면에서든 showAlbumToast('문구') 로 짧은 안내를 띄운다.
let toast = null;
let toastTimer = null;
const toastListeners = new Set();
export function showAlbumToast(message) {
  toast = { id: Date.now(), message };
  toastListeners.forEach((listener) => listener());
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast = null; toastListeners.forEach((listener) => listener()); }, 2400);
}
function AlbumToaster() {
  const current = useSyncExternalStore((listener) => { toastListeners.add(listener); return () => toastListeners.delete(listener); }, () => toast, () => null);
  return <div className="album-toast-region" aria-live="polite">{current && <div key={current.id} className="album-toast">{current.message}</div>}</div>;
}

// ── 확인 시트: 되돌릴 수 없는 동작(삭제·해제) 전에 한 번 더 묻는다.
export function AlbumConfirm({ title, description, confirmLabel = '확인', danger = false, onConfirm, onCancel }) {
  useEffect(() => {
    const onKey = (event) => { if (event.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);
  return (
    <div className="album-confirm" role="presentation" onClick={onCancel}>
      <div className="album-confirm__sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(event) => event.stopPropagation()}>
        <strong>{title}</strong>
        {description && <p>{description}</p>}
        <div className="album-confirm__actions">
          <button type="button" onClick={onCancel}>취소</button>
          <button type="button" className={danger ? 'is-danger' : 'is-primary'} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

// const [confirmElement, askConfirm] = useAlbumConfirm();  →  askConfirm({ title, description, confirmLabel, danger, onConfirm })
export function useAlbumConfirm() {
  const [request, setRequest] = useState(null);
  const close = () => setRequest(null);
  const element = request ? <AlbumConfirm {...request} onCancel={close} onConfirm={() => { close(); request.onConfirm(); }} /> : null;
  return [element, setRequest];
}

export function AlbumPage({ title, intro, children, footer, onBack, onBeforeBack, preferOnBack = false, topAction }) {
  const navigate = useNavigate();
  const location = useLocation();
  const draft = useAlbumDraft();
  const stage = getAlbumStage(location.pathname);
  const { session, ready: sessionReady } = useAlbumSession();
  const ready = draft.ready && sessionReady;
  const resumePath = `${location.pathname}${location.search}`;

  useEffect(() => {
    if (ready && stage) albumDraft.setLastPath(resumePath);
  }, [ready, stage, resumePath]);

  // 사진첩 화면으로 이동할 때마다(뒤로 가기 포함) 맨 위에서 시작한다.
  useEffect(() => { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); }, [location.key]);

  useEffect(() => {
    const index = window.history.state?.idx;
    if (Number.isInteger(index)) {
      visitedAlbumEntries.set(index, location.key);
    }
  }, [location.key]);

  // 뒤로 가기: 이번 접속에서 바로 앞에 본 사진첩 화면이 있으면 그 화면으로(다른 화면에서 들어온 경우도 그대로 반영),
  // 없으면(새로고침·이어서 만들기 직후 등) 화면마다 정해 둔 이전 단계로 간다. 정해 둔 단계로 갈 때는 기록을 바꿔치기해서 갇히지 않게 한다.
  function goBack() {
    onBeforeBack?.();
    const index = window.history.state?.idx;
    const hasPrevious = Number.isInteger(index) && visitedAlbumEntries.has(index - 1) && !location.state?.resumed;
    if (!preferOnBack && hasPrevious) {
      navigate(-1);
      return;
    }
    markBackNavigation();
    if (onBack) onBack();
    else navigate('/album/method', { replace: true });
  }

  if (!ready) return <section className="album-flow"><div role="status" className="album-flow__loading">작업 내용을 불러오는 중이에요.</div></section>;

  const gate = getAlbumGate(location.pathname, draft, Boolean(session), resumePath);

  return (
    <section className="album-flow">
      <header className="album-flow__header">
        <button type="button" className="album-flow__back" aria-label="뒤로 가기" onClick={goBack}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 4-8 8 8 8" /></svg>
        </button>
        <span className="album-flow__brand">RE · 사진첩</span>
        <span className="album-flow__header-action">{topAction}</span>
      </header>
      {stage && <div className="album-flow__progress" role="progressbar" aria-valuemin="1" aria-valuemax={stage.total} aria-valuenow={stage.index + 1} aria-label={`제작 진행 ${stage.index + 1}단계 / ${stage.total}단계 ${stage.label}`}><div className="album-flow__progress-bar">{Array.from({ length: stage.total }, (_, index) => <span key={index} className={index <= stage.index ? 'is-done' : ''} />)}</div><small>{stage.index + 1}/{stage.total} · {stage.label}</small></div>}
      <div className="album-flow__body">
        {gate ? <div className="album-flow__heading"><h1>{gate.title}</h1><p>{gate.message}</p></div> : <>
          {title && <div className="album-flow__heading"><h1>{title}</h1>{intro && <p>{intro}</p>}</div>}
          {children}
        </>}
      </div>
      {gate ? <div className="album-flow__footer"><AlbumButton onClick={() => navigate(gate.to, { replace: true, state: gate.state })}>{gate.action}</AlbumButton></div> : footer && <div className="album-flow__footer">{footer}</div>}
      <AlbumToaster />
    </section>
  );
}

export function AlbumButton({ children, ...props }) {
  return <button type="button" className="album-flow__primary" {...props}>{children}</button>;
}
