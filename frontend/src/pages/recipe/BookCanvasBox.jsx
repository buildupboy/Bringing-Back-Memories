import { useLayoutEffect, useRef, useState } from 'react';
import { changeBookFrame } from './bookCanvasLayout.js';

const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

export default function BookCanvasBox({ id, frame, edit, selected, label, onSelect, onChange, photo, canMove = true, slotDrag, dropTarget, children }) {
  const gesture = useRef(null);
  const contentRef = useRef(null);
  const innerRef = useRef(null);
  const [live, setLive] = useState(null);
  const [overflow, setOverflow] = useState(false);
  const rect = live ?? frame;
  const [fit, setFit] = useState(frame.fontScale ?? 1);
  // 칸을 줄이면 글자가 잘리지 않도록 칸에 들어갈 때까지 글자를 줄인다
  useLayoutEffect(() => {
    const inner = innerRef.current;
    const content = contentRef.current;
    if (photo || !inner || !content) return;
    let s = frame.fontScale ?? 1;
    inner.style.zoom = s;
    for (let n = 0; n < 14 && s > 0.35 && content.scrollHeight > content.clientHeight + 1; n += 1) {
      s = Math.max(0.35, s * 0.93);
      inner.style.zoom = s;
    }
    setFit(s);
  }, [photo, rect.w, rect.h, frame.fontScale, children]);
  useLayoutEffect(() => {
    if (!edit || !selected || photo) return undefined;
    const content = contentRef.current;
    const inner = innerRef.current;
    const check = () => setOverflow(content.scrollHeight > content.clientHeight + 2);
    const observer = new ResizeObserver(check);
    observer.observe(content);
    observer.observe(inner);
    check();
    return () => observer.disconnect();
  }, [edit, selected, photo, frame.fontScale, children]);

  const start = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    onSelect();
    if (!canMove || (!selected && event.pointerType !== 'mouse')) return;
    const page = event.currentTarget.parentElement.getBoundingClientRect();
    if (!page.width || !page.height) return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = {
      pointer: event.pointerId, x: event.clientX, y: event.clientY, page, frame,
      resize: Boolean(event.target.closest('[data-book-resize]')),
    };
  };
  const move = (event) => {
    const g = gesture.current;
    if (!g || g.pointer !== event.pointerId) return;
    const dx = event.clientX - g.x;
    const dy = event.clientY - g.y;
    if (!g.next && Math.hypot(dx, dy) < 3) return;
    g.next = changeBookFrame(g.frame, dx / g.page.width * 100, dy / g.page.height * 100, g.resize);
    setLive(g.next);
  };
  const end = (event, save) => {
    const g = gesture.current;
    if (!g || g.pointer !== event.pointerId) return;
    gesture.current = null;
    setLive(null);
    if (save && g.next) onChange(id, g.next);
  };
  const keyDown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect();
      return;
    }
    const delta = arrows[event.key];
    if (!delta || !canMove) return;
    event.preventDefault();
    onSelect();
    onChange(id, changeBookFrame(frame, delta[0] * 2, delta[1] * 2, event.shiftKey));
  };
  return (
    <div
      className={`r-book-box${edit ? ' is-editable' : ''}${selected ? ' is-selected' : ''}${slotDrag ? ' is-slot' : ''}${dropTarget ? ' is-drop-target' : ''}`}
      data-book-object={id}
      style={{ left: `${rect.x}%`, top: `${rect.y}%`, width: `${rect.w}%`, height: `${rect.h}%` }}
      role={edit ? 'button' : undefined}
      tabIndex={edit ? 0 : undefined}
      aria-label={edit ? label : undefined}
      aria-pressed={edit ? Boolean(selected) : undefined}
      onPointerDown={edit ? start : undefined}
      onPointerMove={edit ? move : undefined}
      onPointerUp={edit ? (event) => end(event, true) : undefined}
      onPointerCancel={edit ? (event) => end(event, false) : undefined}
      onLostPointerCapture={edit ? (event) => end(event, false) : undefined}
      onKeyDown={edit ? keyDown : undefined}
      onClick={edit ? onSelect : undefined}
      {...slotDrag}
    >
      <div ref={contentRef} className="r-book-box__content">
        {photo ? children : <div ref={innerRef} style={{ zoom: fit, textAlign: frame.align }}>{children}</div>}
      </div>
      {edit && selected && canMove && !slotDrag && <span aria-hidden="true" className="r-book-box__move" />}
      {edit && selected && canMove && !slotDrag && <span aria-hidden="true" data-book-resize className="r-book-box__resize" />}
      {edit && selected && !photo && overflow && <span className="r-book-box__warning" role="status">글이 일부 잘려요</span>}
    </div>
  );
}
