// 페이지 편집 제스처.
//  - useSlotGestures: 캔버스에서 사진을 끌어 다른 칸(빈 칸 포함)과 교환·이동한다.
//      마우스는 8px 이상 끌면 바로 시작, 터치는 칸을 길게(0.35초) 누른 뒤 끈다.
//  - useCropGestures: 크롭 조정 영역에서 사진이 칸 안에 보이는 부분을 끌어 맞추고, 두 손가락·휠로 확대한다.
import { useEffect, useRef, useState } from 'react';

const LONG_PRESS_MS = 350;
const MOVE_THRESHOLD = 8;
const MIN_SCALE = 1;
const MAX_SCALE = 2;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function useSlotGestures({ enabled, onSlotSwap }) {
  const [drag, setDrag] = useState(null);
  const gesture = useRef({ mode: 'none', timer: null, suppressClick: false });
  const swapRef = useRef(onSlotSwap);
  swapRef.current = onSlotSwap;

  // 끌어서 교환하는 동안에는 화면이 같이 스크롤되지 않게 막는다.
  useEffect(() => {
    if (!drag) return undefined;
    const stop = (event) => event.preventDefault();
    document.addEventListener('touchmove', stop, { passive: false });
    return () => document.removeEventListener('touchmove', stop);
  }, [Boolean(drag)]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => clearTimeout(gesture.current.timer), []);

  function reset() {
    clearTimeout(gesture.current.timer);
    const suppress = gesture.current.suppressClick;
    gesture.current = { mode: 'none', timer: null, suppressClick: suppress };
    setDrag(null);
    // 끌기 직후의 클릭만 막고, 클릭이 오지 않았다면 잠시 뒤 해제한다.
    if (suppress) setTimeout(() => { gesture.current.suppressClick = false; }, 60);
  }

  const slotUnder = (x, y) => {
    const element = document.elementFromPoint(x, y)?.closest('[data-slot-index]');
    return element ? Number(element.dataset.slotIndex) : null;
  };

  function bind(index, hasPhoto) {
    if (!enabled) return {};
    return {
      'data-slot-index': index,
      onPointerDown(event) {
        if (!hasPhoto || (event.pointerType === 'mouse' && event.button !== 0)) return;
        event.currentTarget.setPointerCapture?.(event.pointerId);
        const g = gesture.current;
        clearTimeout(g.timer);
        Object.assign(g, { mode: 'pending', index, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, lastX: event.clientX, lastY: event.clientY });
        g.timer = setTimeout(() => {
          if (g.mode !== 'pending') return;
          g.mode = 'drag';
          navigator.vibrate?.(10);
          setDrag({ from: index, over: null, x: g.lastX, y: g.lastY });
        }, LONG_PRESS_MS);
      },
      onPointerMove(event) {
        const g = gesture.current;
        if (event.pointerId !== g.pointerId) return;
        g.lastX = event.clientX; g.lastY = event.clientY;
        if (g.mode === 'pending' && Math.hypot(event.clientX - g.startX, event.clientY - g.startY) >= MOVE_THRESHOLD) {
          clearTimeout(g.timer);
          if (event.pointerType === 'mouse') g.mode = 'drag'; // 마우스는 길게 누르지 않아도 바로 끈다.
          else { g.mode = 'none'; return; } // 터치는 길게 누르기 전에 움직이면 스크롤로 본다.
        }
        if (g.mode === 'drag') {
          g.suppressClick = true;
          const over = slotUnder(event.clientX, event.clientY);
          setDrag({ from: g.index, over: over === g.index ? null : over, x: event.clientX, y: event.clientY });
        }
      },
      onPointerUp(event) {
        const g = gesture.current;
        if (event.pointerId !== g.pointerId) return;
        if (g.mode === 'drag') {
          const over = slotUnder(event.clientX, event.clientY);
          if (over !== null && over !== g.index) swapRef.current(g.index, over);
        }
        reset();
      },
      onPointerCancel() { reset(); },
      onDragStart(event) { event.preventDefault(); }, // 브라우저 기본 이미지 끌기가 포인터 이벤트를 취소하지 않게 한다.
      onClickCapture(event) {
        if (gesture.current.suppressClick) {
          gesture.current.suppressClick = false;
          event.stopPropagation();
          event.preventDefault();
        }
      },
    };
  }

  return { bind, drag };
}

// 사진이 칸 안에서 얼마나 움직일 수 있는지(px) 계산한다.
//  - 꽉 채우기(cover): 칸보다 넘치는 만큼 + 확대한 만큼
//  - 전체 보이기(contain): 확대한 만큼만
function panRange(frame, crop) {
  const rect = frame.getBoundingClientRect();
  const img = frame.querySelector('img');
  const w = img?.naturalWidth;
  const h = img?.naturalHeight;
  let overflowX = 0;
  let overflowY = 0;
  if (w && h && crop.fit !== 'contain') {
    const fill = Math.max(rect.width / w, rect.height / h);
    overflowX = Math.max(0, w * fill - rect.width);
    overflowY = Math.max(0, h * fill - rect.height);
  }
  const s = crop.scale || 1;
  return { rangeX: (s - 1) * rect.width + s * overflowX, rangeY: (s - 1) * rect.height + s * overflowY };
}

export function useCropGestures({ crop, onChange, onCommit }) {
  const ref = useRef(null);
  const pointers = useRef(new Map());
  const state = useRef({});
  const latest = useRef({ crop, onChange, onCommit });
  latest.current = { crop, onChange, onCommit };
  const wheelTimer = useRef(null);

  const finish = () => {
    if (state.current.changed) latest.current.onCommit(state.current.crop);
    state.current = {};
  };

  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const onWheel = (event) => {
      event.preventDefault();
      const base = state.current.wheelCrop || latest.current.crop;
      const next = { ...base, scale: Math.round(clamp(base.scale - event.deltaY * 0.002, MIN_SCALE, MAX_SCALE) * 100) / 100 };
      state.current.wheelCrop = next;
      latest.current.onChange(next);
      clearTimeout(wheelTimer.current);
      wheelTimer.current = setTimeout(() => { latest.current.onCommit(next); state.current.wheelCrop = null; }, 250);
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => { element.removeEventListener('wheel', onWheel); clearTimeout(wheelTimer.current); };
  }, []);

  const handlers = {
    onPointerDown(event) {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.currentTarget.setPointerCapture?.(event.pointerId);
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const s = state.current;
      if (pointers.current.size === 2) {
        const [a, b] = [...pointers.current.values()];
        Object.assign(s, { mode: 'pinch', startDistance: distance(a, b) || 1, startScale: latest.current.crop.scale, crop: latest.current.crop });
      } else if (pointers.current.size === 1) {
        Object.assign(s, { mode: 'pan', lastX: event.clientX, lastY: event.clientY, crop: latest.current.crop, changed: false });
      }
    },
    onPointerMove(event) {
      if (!pointers.current.has(event.pointerId)) return;
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const s = state.current;
      if (s.mode === 'pinch' && pointers.current.size >= 2) {
        const [a, b] = [...pointers.current.values()];
        s.crop = { ...s.crop, scale: Math.round(clamp(s.startScale * (distance(a, b) / s.startDistance), MIN_SCALE, MAX_SCALE) * 100) / 100 };
        s.changed = true;
        latest.current.onChange(s.crop);
      } else if (s.mode === 'pan' && pointers.current.size === 1) {
        const dx = event.clientX - s.lastX;
        const dy = event.clientY - s.lastY;
        s.lastX = event.clientX; s.lastY = event.clientY;
        const { rangeX, rangeY } = panRange(event.currentTarget, s.crop);
        // 사진이 손가락을 따라 움직이도록 표시 위치(%)를 반대로 옮긴다. 움직일 여지가 없는 방향은 그대로 둔다.
        const x = rangeX > 1 ? clamp(s.crop.x - (dx / rangeX) * 100, 0, 100) : s.crop.x;
        const y = rangeY > 1 ? clamp(s.crop.y - (dy / rangeY) * 100, 0, 100) : s.crop.y;
        if (x === s.crop.x && y === s.crop.y) return;
        s.crop = { ...s.crop, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
        s.changed = true;
        latest.current.onChange(s.crop);
      }
    },
    onPointerUp(event) {
      pointers.current.delete(event.pointerId);
      if (!pointers.current.size) finish();
      else if (state.current.mode === 'pinch') { // 한 손가락만 남으면 갑자기 튀지 않도록 위치 조정은 새로 시작하지 않는다.
        if (state.current.changed) latest.current.onCommit(state.current.crop);
        state.current = { mode: 'none' };
      }
    },
    onPointerCancel(event) {
      pointers.current.delete(event.pointerId);
      if (!pointers.current.size) finish();
    },
    onDragStart(event) { event.preventDefault(); },
  };

  return { ref, handlers };
}
