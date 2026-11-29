import './AlbumFlow.css';

export function AlbumButton({ children, ...props }) {
  return <button type="button" className="album-flow__primary" {...props}>{children}</button>;
}

export default function AlbumFlowFrame({ brand = 'RE · 사진첩', stage, title, intro, children, footer, onBack, topAction, overlay, className = '' }) {
  return (
    <section className={`album-flow ${className}`.trim()}>
      <header className="album-flow__header">
        <button type="button" className="album-flow__back" aria-label="뒤로 가기" onClick={onBack}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 4-8 8 8 8" /></svg>
        </button>
        <span className="album-flow__brand">{brand}</span>
        <span className="album-flow__header-action">{topAction}</span>
      </header>
      {stage && <div className="album-flow__progress" role="progressbar" aria-valuemin="1" aria-valuemax={stage.total} aria-valuenow={stage.index + 1} aria-label={`제작 진행 ${stage.index + 1}단계 / ${stage.total}단계 ${stage.label}`}><div className="album-flow__progress-bar">{Array.from({ length: stage.total }, (_, index) => <span key={index} className={index <= stage.index ? 'is-done' : ''} />)}</div><small>{stage.index + 1}/{stage.total} · {stage.label}</small></div>}
      <div className="album-flow__body">
        {title && <div className="album-flow__heading"><h1>{title}</h1>{intro && <p>{intro}</p>}</div>}
        {children}
      </div>
      {footer && <div className="album-flow__footer">{footer}</div>}
      {overlay}
    </section>
  );
}
