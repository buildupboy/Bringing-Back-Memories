import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import './AlbumFlow.css';

const visitedAlbumEntries = new Map();

export function AlbumPage({ title, intro, children, footer, onBack, onBeforeBack, preferOnBack = false, topAction }) {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const index = window.history.state?.idx;
    if (Number.isInteger(index)) visitedAlbumEntries.set(index, location.key);
  }, [location.key]);

  function goBack() {
    onBeforeBack?.();
    const index = window.history.state?.idx;
    if (!preferOnBack && Number.isInteger(index) && visitedAlbumEntries.has(index - 1)) {
      navigate(-1);
      return;
    }
    if (onBack) onBack();
    else navigate('/album/method', { replace: true });
  }

  return (
    <section className="album-flow">
      <header className="album-flow__header">
        <button type="button" className="album-flow__back" aria-label="뒤로 가기" onClick={goBack}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 4-8 8 8 8" /></svg>
        </button>
        <span className="album-flow__brand">RE · 사진첩</span>
        <span className="album-flow__header-action">{topAction}</span>
      </header>
      <div className="album-flow__body">
        {title && <div className="album-flow__heading"><h1>{title}</h1>{intro && <p>{intro}</p>}</div>}
        {children}
      </div>
      {footer && <div className="album-flow__footer">{footer}</div>}
    </section>
  );
}

export function AlbumButton({ children, ...props }) {
  return <button type="button" className="album-flow__primary" {...props}>{children}</button>;
}
