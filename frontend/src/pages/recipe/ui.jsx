// 레시피 파트 전용 작은 UI 조각 (헤더·푸터·아이콘). 두 영역 이상에서 쓰이면 components/common 으로 올린다.
import { useNavigate } from 'react-router-dom';

const PATHS = {
  back: 'M15 5l-7 7 7 7',
  close: 'M6 6l12 12M18 6L6 18',
  chevron: 'M9 5l7 7-7 7',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  plus: 'M12 5v14M5 12h14',
  video: 'M3 7.5A2.5 2.5 0 015.5 5h7A2.5 2.5 0 0115 7.5v9a2.5 2.5 0 01-2.5 2.5h-7A2.5 2.5 0 013 16.5zM15 10l6-3v10l-6-3',
  pencil: 'M4 20l1-4L16.5 4.5a2 2 0 012.8 0l.2.2a2 2 0 010 2.8L8 19zM14 7l3 3',
  lines: 'M5 7h14M5 12h14M5 17h9',
  mic: 'M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3zM6 11a6 6 0 0012 0M12 17v4',
  camera: 'M4 8h3l1.5-2h7L17 8h3v11H4zM12 17a3.5 3.5 0 100-7 3.5 3.5 0 000 7z',
  play: 'M8 5l11 7-11 7z',
  pause: 'M8 5v14M16 5v14',
  info: 'M12 8v.01M11 12h1v5h1M12 21a9 9 0 110-18 9 9 0 010 18z',
  warn: 'M12 4l9 16H3zM12 10v4M12 17v.01',
  drag: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M9 9v.01',
  share: 'M12 4v12M8 8l4-4 4 4M5 14v6h14v-6',
  book: 'M5 4h10a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h10',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v6h-6v-2h4z',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
};

export function Icon({ name, size }) {
  return (
    <svg className="r-icon" viewBox="0 0 24 24" aria-hidden="true" style={size ? { width: size, height: size } : undefined}>
      <path d={PATHS[name]} />
    </svg>
  );
}

// 상단 바. left: 'back'(기본) | 'close' | null / right: 문자열 또는 노드
export function RHeader({ title, left = 'back', right, onRight, onLeft }) {
  const navigate = useNavigate();
  const handleLeft = onLeft ?? (() => navigate(-1));
  return (
    <header className="r-head">
      <div className="r-head__side">
        {left && (
          <button type="button" className="r-iconbtn" aria-label={left === 'close' ? '닫기' : '뒤로'} onClick={handleLeft}>
            <Icon name={left} />
          </button>
        )}
      </div>
      <h1 className="r-head__title">{title}</h1>
      <div className="r-head__side r-head__side--end">
        {right &&
          (onRight ? (
            <button type="button" onClick={onRight}>
              {right}
            </button>
          ) : (
            <span>{right}</span>
          ))}
      </div>
    </header>
  );
}

export function Screen({ children }) {
  return <div className="r-screen">{children}</div>;
}
export function Body({ children, className = '' }) {
  return <div className={`r-body ${className}`}>{children}</div>;
}
export function Foot({ children, note }) {
  return (
    <footer className="r-foot">
      {note && <p className="r-foot__note">{note}</p>}
      {children}
    </footer>
  );
}

export function Btn({ kind = 'dark', small, className = '', children, ...rest }) {
  return (
    <button type="button" className={`r-btn r-btn--${kind} ${small ? 'r-btn--sm' : ''} ${className}`} {...rest}>
      {children}
    </button>
  );
}

export function Badge({ tone, children }) {
  return <span className={`r-badge ${tone ? `r-badge--${tone}` : ''}`}>{children}</span>;
}

export function Wave({ n = 28, tall = 36 }) {
  return (
    <div className="r-wave" aria-hidden="true" style={{ height: tall }}>
      {Array.from({ length: n }, (_, i) => (
        <i key={i} style={{ height: `${20 + ((i * 37) % 70)}%` }} />
      ))}
    </div>
  );
}
