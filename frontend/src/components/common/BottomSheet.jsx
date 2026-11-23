// 공용 바텀시트. 배경 클릭 / Esc / 손잡이(상단 바)를 아래로 끌어내리면 닫힌다.
import { useEffect, useRef, useState } from 'react';
import './BottomSheet.css';

const CLOSE_DISTANCE = 110; // 이만큼 이상 끌면 닫는다 (px)
const CLOSE_FLICK = 0.5; // 짧게 끌어도 이 속도(px/ms) 이상으로 휙 내리면 닫는다

export default function BottomSheet({ open, onClose, title, children }) {
  const [dy, setDy] = useState(0);
  const [dragging, setDragging] = useState(false);
  const start = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const onDown = (e) => {
    start.current = { y: e.clientY, t: performance.now() };
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e) => {
    if (!start.current) return;
    setDy(Math.max(0, e.clientY - start.current.y)); // 위로는 못 끈다
  };
  const onUp = (e) => {
    if (!start.current) return;
    const d = Math.max(0, e.clientY - start.current.y);
    const speed = d / Math.max(performance.now() - start.current.t, 1);
    start.current = null;
    setDragging(false);
    setDy(0);
    if (d > CLOSE_DISTANCE || (d > 40 && speed > CLOSE_FLICK)) onClose();
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        style={{ transform: dy ? `translateY(${dy}px)` : undefined, transition: dragging ? 'none' : 'transform 0.2s ease-out' }}
      >
        <div className="sheet__grab" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <div className="sheet__handle" aria-hidden="true" />
          {title && <h2 className="sheet__title">{title}</h2>}
        </div>
        {children}
      </section>
    </div>
  );
}
