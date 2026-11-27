// 홈 파트 화면들이 같이 쓰는 작은 UI 조각. 다른 파트에서도 쓰게 되면 components/common 으로 올린다.
import { Link, useNavigate } from 'react-router-dom';
import { findProduct } from '../../../constants/products.js';
import './HomeUI.css';

const PATHS = {
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm9 16-4-4',
  bell: 'M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15zm4 5h4',
  cart: 'M3 4h2l2.4 11h11.7l2.2-8H5.7M10 20a1 1 0 1 0 0-.01M18 20a1 1 0 1 0 0-.01',
  back: 'm15 4-8 8 8 8',
  close: 'M6 6l12 12M18 6 6 18',
  chevron: 'm9 5 7 7-7 7',
  heart: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z',
  share: 'M21 3 10 14M21 3l-7 18-4-7-7-4z',
  image: 'M4 5h16v14H4zm4.5 5a1.5 1.5 0 1 0 0-.01M5 17l5-4 4 3 3-2 3 3',
  doc: 'M6 3h9l4 4v14H6zm3 8h6m-6 4h6',
  mic: 'M9 4a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zm-4 6a7 7 0 0 0 14 0m-7 7v3',
  send: 'M5 12h12m-5-6 6 6-6 6',
  truck: 'M3 7h11v9H3zm11 3h4l3 3v3h-7M7 18.5a1.8 1.8 0 1 0 0-.01M17 18.5a1.8 1.8 0 1 0 0-.01',
  gift: 'M4 9h16v11H4zM3 9h18M12 9v11m0-11c-2-4-6-4-6-1s6 1 6 1 6 2 6-1-4-3-6 1',
  upload: 'M12 16V4m-5 5 5-5 5 5M5 20h14',
  sound: 'M4 9h4l5-4v14l-5-4H4zm12 0a4 4 0 0 1 0 6',
  mute: 'M4 9h4l5-4v14l-5-4H4zm13 0 4 6m0-6-4 6',
  book: 'M5 4h11l3 3v13H5zm4 6h6m-6 4h6',
  calendar: 'M4 6h16v14H4zm0 4h16M8 3v4m8-4v4',
};

export function Icon({ name, size = 20, className = '' }) {
  return (
    <svg className={`home-icon ${className}`} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

export function PlayIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="home-play-icon">
      {/* 모서리를 둥글린 삼각형. 무게중심이 가운데보다 아주 살짝 오른쪽 — 버튼에서 따로 밀지 않는다 */}
      <path d="M9 6.6v10.8c0 .9 1 1.4 1.7.9l8.2-5.4c.7-.4.7-1.4 0-1.8l-8.2-5.4C10 5.2 9 5.7 9 6.6z" />
    </svg>
  );
}

export const productLabel = (type) => findProduct(type)?.name ?? '';

export function formatDuration(sec) {
  const m = Math.floor(sec / 60);
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function formatDurationKo(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m ? `${m}분${s ? ` ${s}초` : ''}` : `${s}초`;
}

// 사진 자리 — 이미지 주소가 있으면 사진을, 없으면 자리표시를 보여 준다
export function Thumb({ tone = 'warm', className = '', src, children }) {
  return (
    <div className={`home-thumb home-thumb--${tone} ${className}`}>
      {src ? <img className="home-thumb__img" src={src} alt="" loading="lazy" /> : <Icon name="image" size={18} className="home-thumb__icon" />}
      {children}
    </div>
  );
}

// 홈 하위 화면 공통 상단 (뒤로 / 제목 / 오른쪽 동작)
export function SubHeader({ title, action, fallback = '/' }) {
  const navigate = useNavigate();
  const goBack = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate(fallback, { replace: true }));
  return (
    <header className="home-sub__header">
      <button type="button" className="home-sub__icon-btn" aria-label="뒤로 가기" onClick={goBack}>
        <Icon name="back" />
      </button>
      <h1 className="home-sub__title">{title}</h1>
      <span className="home-sub__action">{action}</span>
    </header>
  );
}

export function QueryState({ query, label }) {
  if (query.isPending) return <p className="home-state">{label} 불러오는 중…</p>;
  // 로그인이 필요한 API 가 401 을 주면 오류 대신 로그인 안내
  if (query.isError && query.error?.status === 401)
    return (
      <div className="home-state">
        <p>로그인하면 {label}을(를) 볼 수 있어요.</p>
        <Link to="/my/login">로그인하기 ›</Link>
      </div>
    );
  if (query.isError)
    return (
      <div className="home-state home-state--error">
        <p>{label}을(를) 불러오지 못했어요.</p>
        <button type="button" onClick={() => query.refetch()}>다시 시도</button>
      </div>
    );
  return null;
}
