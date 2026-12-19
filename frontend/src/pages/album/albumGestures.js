// 페이지 편집 제스처.
//  - useSlotGestures: 캔버스에서 사진을 끌어 다른 칸(빈 칸 포함)과 교환·이동한다.
//      마우스는 8px 이상 끌면 바로 시작, 터치는 칸을 길게(0.35초) 누른 뒤 끈다.
//  - useCropGestures: 크롭 조정 영역에서 사진이 칸 안에 보이는 부분을 끌어 맞추고, 두 손가락·휠로 확대한다.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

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

// 사진 트레이에서 사진을 끌어 캔버스의 칸에 놓는다. (마우스는 바로, 터치는 길게 누른 뒤)
export function useTrayDrag({ onDrop }) {
  const [drag, setDrag] = useState(null);
  const g = useRef({ mode: 'none', timer: null, suppressClick: false });
  const dropRef = useRef(onDrop);
  dropRef.current = onDrop;

  useEffect(() => {
    if (!drag) return undefined;
    const stop = (event) => event.preventDefault();
    document.addEventListener('touchmove', stop, { passive: false });
    return () => document.removeEventListener('touchmove', stop);
  }, [Boolean(drag)]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => clearTimeout(g.current.timer), []);

  const slotUnder = (x, y) => {
    const element = document.elementFromPoint(x, y)?.closest('[data-slot-index]');
    return element ? Number(element.dataset.slotIndex) : null;
  };
  function reset() {
    clearTimeout(g.current.timer);
    const suppress = g.current.suppressClick;
    g.current = { mode: 'none', timer: null, suppressClick: suppress };
    setDrag(null);
    if (suppress) setTimeout(() => { g.current.suppressClick = false; }, 60);
  }

  function bind(photoId) {
    return {
      onPointerDown(event) {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        event.currentTarget.setPointerCapture?.(event.pointerId);
        clearTimeout(g.current.timer);
        Object.assign(g.current, { mode: 'pending', photoId, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, lastX: event.clientX, lastY: event.clientY });
        g.current.timer = setTimeout(() => {
          if (g.current.mode !== 'pending') return;
          g.current.mode = 'drag';
          navigator.vibrate?.(10);
          setDrag({ photoId, over: null, x: g.current.lastX, y: g.current.lastY });
        }, LONG_PRESS_MS);
      },
      onPointerMove(event) {
        const s = g.current;
        if (event.pointerId !== s.pointerId) return;
        s.lastX = event.clientX; s.lastY = event.clientY;
        if (s.mode === 'pending' && Math.hypot(event.clientX - s.startX, event.clientY - s.startY) >= MOVE_THRESHOLD) {
          clearTimeout(s.timer);
          // 마우스는 바로 끌기. 터치는 가로로 움직이면 트레이 스크롤로 본다.
          if (event.pointerType === 'mouse') s.mode = 'drag'; else { s.mode = 'none'; return; }
        }
        if (s.mode === 'drag') {
          s.suppressClick = true;
          setDrag({ photoId: s.photoId, over: slotUnder(event.clientX, event.clientY), x: event.clientX, y: event.clientY });
        }
      },
      onPointerUp(event) {
        const s = g.current;
        if (event.pointerId !== s.pointerId) return;
        if (s.mode === 'drag') {
          const over = slotUnder(event.clientX, event.clientY);
          if (over !== null) dropRef.current(s.photoId, over);
        }
        reset();
      },
      onPointerCancel() { reset(); },
      onDragStart(event) { event.preventDefault(); },
      onClickCapture(event) {
        if (g.current.suppressClick) { g.current.suppressClick = false; event.stopPropagation(); event.preventDefault(); }
      },
    };
  }
  return { bind, drag };
}

// 표지 사진 제스처.
//  - 꾹 누른 채(0.35초) 끌기: 표지 안에서 사진 영역의 위치를 옮긴다. (표지 밖으로는 나가지 않는다)
//  - 바로 끌기·두 손가락·휠: 사진 속에서 보이는 부분과 확대를 바꾼다. (useCropGestures)
export function useCoverGestures({ crop, offset, onCropChange, onCropCommit, onOffsetChange, onOffsetCommit }) {
  const cropGestures = useCropGestures({ crop, onChange: onCropChange, onCommit: onCropCommit });
  const [moving, setMoving] = useState(false);
  const state = useRef({ mode: 'idle', timer: null });
  const pointerIds = useRef(new Set());
  const latest = useRef({ offset, onOffsetChange, onOffsetCommit });
  latest.current = { offset, onOffsetChange, onOffsetCommit };

  useEffect(() => () => clearTimeout(state.current.timer), []);

  function release(event) {
    pointerIds.current.delete(event.pointerId);
    const g = state.current;
    clearTimeout(g.timer);
    if (g.mode === 'move') {
      if (g.changed) latest.current.onOffsetCommit(g.offset);
      setMoving(false);
    }
    if (!pointerIds.current.size) state.current = { mode: 'idle', timer: null };
  }

  const handlers = {
    ...cropGestures.handlers,
    onPointerDown(event) {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      pointerIds.current.add(event.pointerId);
      cropGestures.handlers.onPointerDown(event);
      const g = state.current;
      clearTimeout(g.timer);
      if (pointerIds.current.size > 1) { g.mode = 'crop'; return; } // 두 손가락은 확대
      Object.assign(g, { mode: 'pending', startX: event.clientX, startY: event.clientY, lastX: event.clientX, lastY: event.clientY, offset: latest.current.offset, changed: false });
      g.timer = setTimeout(() => {
        if (g.mode !== 'pending') return;
        g.mode = 'move';
        setMoving(true);
        navigator.vibrate?.(10);
      }, LONG_PRESS_MS);
    },
    onPointerMove(event) {
      const g = state.current;
      if (g.mode === 'pending') {
        if (Math.hypot(event.clientX - g.startX, event.clientY - g.startY) < MOVE_THRESHOLD) return;
        clearTimeout(g.timer); // 꾹 누르기 전에 움직였으면 사진 속 보이는 부분 조정
        g.mode = 'crop';
      }
      if (g.mode !== 'move') { cropGestures.handlers.onPointerMove(event); return; }
      const cover = event.currentTarget.closest('.album-cover')?.getBoundingClientRect();
      const wrap = event.currentTarget.closest('.album-cover__photo-wrap')?.getBoundingClientRect();
      if (!cover || !wrap || !cover.width) return;
      // 사진 영역이 표지 밖으로 나가지 않도록 이동량(px)을 제한한 뒤, 표지 너비 대비 %로 바꿔 더한다.
      const dx = Math.min(cover.right - wrap.right, Math.max(cover.left - wrap.left, event.clientX - g.lastX));
      const dy = Math.min(cover.bottom - wrap.bottom, Math.max(cover.top - wrap.top, event.clientY - g.lastY));
      g.lastX = event.clientX; g.lastY = event.clientY;
      if (!dx && !dy) return;
      g.offset = {
        x: Math.round((g.offset.x + (dx / cover.width) * 100) * 100) / 100,
        y: Math.round((g.offset.y + (dy / cover.width) * 100) * 100) / 100,
      };
      g.changed = true;
      latest.current.onOffsetChange(g.offset);
    },
    onPointerUp(event) {
      cropGestures.handlers.onPointerUp(event);
      release(event);
    },
    onPointerCancel(event) {
      cropGestures.handlers.onPointerCancel(event);
      release(event);
    },
  };

  return { ref: cropGestures.ref, handlers, moving };
}

// 편집 화면의 페이지 미리보기 확대·축소.
//  - 두 손가락 벌리기·오므리기: 확대·축소, 두 손가락 끌기: 확대한 페이지를 이리저리 옮겨 보기
//  - 마우스 휠·트랙패드 핀치: 확대·축소
//  - 사진이 없는 부분(여백·빈 칸·바깥 배경)을 좌클릭한 채 끌기: 확대한 페이지를 옮겨 보기 (사진을 끌면 지금처럼 칸 교환)
// 확대해도 손가락(마우스) 아래의 지점이 그 자리에 머물도록 스크롤 위치를 맞춘다.
export const PAGE_ZOOM = { min: 1, max: 3 };
const PAN_EXCLUDE = '.album-editor__slot:not(.is-empty), .album-editor__box-tools, .album-editor__box-corner, .album-editor__text, .album-editor__zoom';
// 페이지 칸(book)은 작업 내용을 불러온 뒤에야 화면에 생기므로, ref 객체 대신 elementRef(콜백 ref)로 요소를 받아 그때 연결한다.
export function usePageZoom({ zoom, onZoom }) {
  const [element, setElement] = useState(null);
  const latest = useRef({ zoom, onZoom });
  latest.current = { zoom, onZoom };
  const anchor = useRef(null);

  // 기준점(화면 안 좌표)을 기억해 두고 새 배율을 요청한다.
  const requestZoom = (next, point) => {
    const target = Math.round(clamp(next, PAGE_ZOOM.min, PAGE_ZOOM.max) * 100) / 100;
    if (!element || target === latest.current.zoom) return;
    const rect = element.getBoundingClientRect();
    const localX = point ? point.x - rect.left : rect.width / 2;
    const localY = point ? point.y - rect.top : rect.height / 2;
    anchor.current = { localX, localY, contentX: element.scrollLeft + localX, contentY: element.scrollTop + localY, zoom: latest.current.zoom };
    latest.current.onZoom(target);
  };
  const requestRef = useRef(requestZoom);
  requestRef.current = requestZoom;

  useLayoutEffect(() => {
    const a = anchor.current;
    if (!element || !a) return;
    const ratio = zoom / a.zoom;
    element.scrollLeft = a.contentX * ratio - a.localX;
    element.scrollTop = a.contentY * ratio - a.localY;
    anchor.current = null;
  }, [zoom, element]);

  useEffect(() => {
    if (!element) return undefined;
    let pinch = null;
    const center = (touches) => ({ x: (touches[0].clientX + touches[1].clientX) / 2, y: (touches[0].clientY + touches[1].clientY) / 2 });
    const spread = (touches) => Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY) || 1;
    const onStart = (event) => {
      if (event.touches.length === 2) pinch = { spread: spread(event.touches), zoom: latest.current.zoom, center: center(event.touches) };
    };
    const onMove = (event) => {
      if (!pinch || event.touches.length !== 2) return;
      event.preventDefault();
      const mid = center(event.touches);
      element.scrollLeft -= mid.x - pinch.center.x;
      element.scrollTop -= mid.y - pinch.center.y;
      pinch.center = mid;
      requestRef.current(pinch.zoom * (spread(event.touches) / pinch.spread), mid);
    };
    const onEnd = (event) => { if (event.touches.length < 2) pinch = null; };
    const onWheel = (event) => {
      event.preventDefault();
      const delta = event.deltaMode === 1 ? event.deltaY * 33 : event.deltaY; // 줄 단위(파이어폭스)는 픽셀로 바꾼다.
      requestRef.current(latest.current.zoom * Math.exp(-delta * 0.002), { x: event.clientX, y: event.clientY });
    };
    // 좌클릭 끌기로 옮겨 보기. 사진·손잡이·글상자·확대 버튼 위에서 시작하면 각자의 동작을 한다.
    const swallowClick = (event) => { event.stopPropagation(); event.preventDefault(); };
    const onPointerDown = (event) => {
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      if (event.target.closest(PAN_EXCLUDE)) return;
      if (element.scrollWidth <= element.clientWidth + 1 && element.scrollHeight <= element.clientHeight + 1) return; // 넘친 부분이 없으면 옮길 곳도 없다.
      const start = { x: event.clientX, y: event.clientY, left: element.scrollLeft, top: element.scrollTop };
      let panning = false;
      const move = (next) => {
        const dx = next.clientX - start.x;
        const dy = next.clientY - start.y;
        if (!panning) {
          if (Math.hypot(dx, dy) < MOVE_THRESHOLD) return;
          panning = true;
          element.classList.add('is-panning');
        }
        element.scrollLeft = start.left - dx;
        element.scrollTop = start.top - dy;
      };
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        element.classList.remove('is-panning');
        if (!panning) return;
        // 끌기를 끝낸 자리의 클릭(빈 칸 선택 등)은 무시한다.
        window.addEventListener('click', swallowClick, true);
        setTimeout(() => window.removeEventListener('click', swallowClick, true), 0);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    };
    element.addEventListener('touchstart', onStart, { passive: true });
    element.addEventListener('touchmove', onMove, { passive: false });
    element.addEventListener('touchend', onEnd);
    element.addEventListener('touchcancel', onEnd);
    element.addEventListener('wheel', onWheel, { passive: false });
    element.addEventListener('pointerdown', onPointerDown);
    return () => {
      element.removeEventListener('pointerdown', onPointerDown);
      element.removeEventListener('touchstart', onStart);
      element.removeEventListener('touchmove', onMove);
      element.removeEventListener('touchend', onEnd);
      element.removeEventListener('touchcancel', onEnd);
      element.removeEventListener('wheel', onWheel);
    };
  }, [element]);

  return { zoomTo: (next) => requestZoom(next), elementRef: setElement };
}
