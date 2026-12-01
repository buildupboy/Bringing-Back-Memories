import { useRef, useState } from 'react';
import { albumDraft, getSelectedPhotos } from './albumDraft.js';
import { COVER_FONTS, COVER_TEXT_SIZE, COVER_TITLE_ZOOM, withCoverDefaults } from './albumCover.js';
import { useCoverGestures } from './albumGestures.js';
import { AlbumPhotoVisual, cropStyle } from './AlbumPageCanvas.jsx';
import './AlbumCover.css';


const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// 글상자의 한쪽 변을 끌 때 새 크기와 중심 이동량을 계산한다. 반대편 변은 제자리에 둔다. 단위는 모두 표지 너비의 %.
// size 는 화면에 보이는 크기(확대 zoom 포함), 반환하는 w·h 는 확대 전의 크기, shiftX·shiftY 는 화면 기준 중심 이동량.
function edgeResize(edge, dx, dy, rect, size, zoom, { minW, minH }, leftAnchored = false) {
  const sign = edge === 'r' || edge === 'b' ? 1 : -1;
  if (edge === 'l' || edge === 'r') {
    const old = size.w / zoom;
    const w = Math.max(minW, old + (sign * (dx / rect.width) * 100) / zoom);
    // 가운데 기준이면 늘어난 양의 절반만큼, 왼쪽 기준이면 왼쪽 변을 끌 때만 늘어난 양만큼 중심을 옮긴다.
    const grow = (w - old) * zoom;
    return { w, shiftX: leftAnchored ? (edge === 'l' ? -grow : 0) : (sign * grow) / 2 };
  }
  const old = size.h / zoom;
  const h = Math.max(minH(old), old + (sign * (dy / rect.width) * 100) / zoom);
  return { h, shiftY: (sign * (h - old) * zoom) / 2 };
}

// 글상자(제목·추가 글). 끌어서 옮기고, 선택하면 나타나는 모서리 손잡이를 끌어 크기를 바꾼다.
// onMove(dxPx, dyPx, coverRect) / onResize(delta 배율) 로 끄는 중 값을, 끝나면 onEnd() 로 저장하게 한다.
function CoverBox({ as: Tag = 'div', className, style, selected, editable, onSelect, onMove, onResize, onEdge, onEnd, onRemove, label, children }) {
  const drag = useRef(null);
  const start = (mode) => (event) => {
    if (!editable || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.stopPropagation();
    event.preventDefault();
    onSelect();
    const cover = event.currentTarget.closest('.album-cover').getBoundingClientRect();
    const box = event.currentTarget.closest('[data-cover-box]').getBoundingClientRect();
    drag.current = { mode, x: event.clientX, y: event.clientY, rect: cover, size: { w: (box.width / cover.width) * 100, h: (box.height / cover.width) * 100 }, moved: false };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const move = (event) => {
    const d = drag.current;
    if (!d) return;
    const dx = event.clientX - d.x;
    const dy = event.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 3) return;
    d.moved = true;
    if (d.mode === 'move') onMove(dx, dy, d.rect);
    else if (d.mode.startsWith('edge:')) onEdge(d.mode.slice(5), dx, dy, d.rect, d.size);
    else onResize(1 + (dx + dy) / 2 / (d.rect.width * 0.4));
  };
  const end = (event) => {
    const d = drag.current;
    drag.current = null;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    if (d?.moved) onEnd();
  };
  return (
    <Tag data-cover-box className={`${className}${editable ? ' is-box' : ''}${selected ? ' is-box-selected' : ''}`} style={style}
      onPointerDown={start('move')} onPointerMove={move} onPointerUp={end} onPointerCancel={end} aria-label={editable ? label : undefined}>
      {children}
      {editable && selected && <>
        {['l', 'r', 't', 'b'].map((edge) => <span key={edge} className={`album-cover__edge is-${edge}`} onPointerDown={start(`edge:${edge}`)} onPointerMove={move} onPointerUp={end} onPointerCancel={end} aria-hidden="true" />)}
        {onRemove && <button type="button" className="album-cover__remove" aria-label="이 글상자 삭제" onPointerDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); onRemove(); }}>×</button>}
        <span className="album-cover__handle" onPointerDown={start('resize')} onPointerMove={move} onPointerUp={end} onPointerCancel={end} aria-hidden="true" />
      </>}
    </Tag>
  );
}

// 앨범 표지 미리보기. 편집 화면(editable)에서는 사진을 끌어 보이는 부분을 맞추고, 휠·두 손가락으로 확대한다.
export function CoverPreview({ draft, editable = false, overrides = null, selectedBox = null, onSelectBox = null }) {
  const cover = { ...draft.albumDesign.cover, ...overrides };
  const photo = getSelectedPhotos(draft).find((item) => item.id === cover.photoId);
  return <CoverSurface value={cover} photo={photo} renderPhoto={(item) => <AlbumPhotoVisual key={item.id} photo={item} draft={draft} />}
    editable={editable} selectedBox={selectedBox} onSelectBox={onSelectBox} onChange={albumDraft.setAlbumCover} />;
}

export function CoverSurface({ value, photo, renderPhoto, editable = false, selectedBox = null, onSelectBox, onChange, fallbackTitle = '우리 가족의 사진첩', showEmpty = true, className = '' }) {
  const cover = withCoverDefaults(value);
  const title = cover.title.trim() || fallbackTitle;
  const font = COVER_FONTS.find((item) => item.id === cover.font) || COVER_FONTS[0];
  const [live, setLive] = useState(null); // 끄는 동안의 미리보기 값. 손을 떼면 저장한다.
  const [liveOffset, setLiveOffset] = useState(null);
  const crop = live || cover.crop;
  const offset = liveOffset || cover.photoOffset;
  const fractions = { w: (cover.photoSize * cover.photoWidth) / 10000, h: (cover.photoSize * cover.photoHeight) / 10000 };
  const { ref, handlers, moving } = useCoverGestures({
    crop: cover.crop, offset: cover.photoOffset,
    onCropChange: setLive,
    onCropCommit: (next) => { onChange?.('crop', next); setLive(null); },
    onOffsetChange: setLiveOffset,
    onOffsetCommit: (next) => { onChange?.('photoOffset', next); setLiveOffset(null); },
  });
  const canEdit = editable && Boolean(photo);
  // 글상자를 끄는 동안의 미리보기 값. 손을 떼면 저장한다.
  const [liveBox, setLiveBox] = useState(null); // { id: 'title'|글상자 id, ... }
  const select = (id) => onSelectBox?.(id);
  const titleOffset = liveBox?.id === 'title' && liveBox.offset ? liveBox.offset : cover.titleOffset;
  const titleZoom = liveBox?.id === 'title' && liveBox.zoom ? liveBox.zoom : cover.titleZoom;
  const leftAnchored = ['modern', 'minimal'].includes(cover.style); // 제목이 왼쪽 정렬인 스타일은 왼쪽 끝을 기준으로 폭이 늘어난다.
  const titleBox = liveBox?.id === 'title' && liveBox.box ? liveBox.box : cover.titleBox;
  const texts = cover.texts.map((item) => (liveBox?.id === item.id ? { ...item, ...liveBox.values } : item));
  const itemFont = (item) => COVER_FONTS.find((f) => f.id === item.font) || null;
  const commitTexts = (next) => onChange?.('texts', next);

  return (
    <div
      className={`album-cover is-${cover.style} ${className}`.trim()}
      style={{ '--cover-title-font': font.family, '--cover-title-weight': font.weight, '--cover-photo-w': fractions.w, '--cover-photo-h': fractions.h, '--cover-crop-w': cover.photoWidth / 100, '--cover-crop-h': cover.photoHeight / 100, '--cover-offset-x': offset.x, '--cover-offset-y': offset.y, '--title-x': titleOffset.x, '--title-y': titleOffset.y, '--title-zoom': titleZoom, '--title-w': titleBox.w == null ? 'max-content' : `${titleBox.w}cqw`, '--title-maxw': titleBox.w == null ? '86cqw' : 'none', '--title-h': titleBox.h == null ? '0px' : `${titleBox.h}cqw`, '--title-ax': leftAnchored ? '0%' : '-50%' }}
      onPointerDown={editable ? (event) => { if (!event.target.closest('[data-cover-box]')) select(null); } : undefined}
    >
      <div className="album-cover__inner">
        {/* 제목 자리(ghost)는 항상 기본 크기로 자리만 차지하고, 실제로 보이는 글상자(visual)는 그 위에 겹쳐서 놓는다.
            그래서 제목 글상자를 늘리거나 줄이거나 옮겨도 사진 칸은 변하지 않는다. */}
        <div className="album-cover__title album-cover__title-ghost"><span aria-hidden="true">{title}</span>
        <CoverBox className="album-cover__title album-cover__title-visual" editable={editable} selected={selectedBox === 'title'} onSelect={() => select('title')} label="제목 글상자. 끌어서 옮기고, 모서리 손잡이로 크기를 바꿔요."
          onMove={(dx, dy, rect) => setLiveBox({ id: 'title', offset: { x: clamp(cover.titleOffset.x + (dx / rect.width) * 100, -100, 100), y: clamp(cover.titleOffset.y + (dy / rect.width) * 100, -100, 100) } })}
          onResize={(ratio) => setLiveBox({ id: 'title', zoom: clamp(cover.titleZoom * ratio, COVER_TITLE_ZOOM.min, COVER_TITLE_ZOOM.max) })}
          onEdge={(edge, dx, dy, rect, size) => {
            // 끄는 동안 저장된 값(cover)은 바뀌지 않으므로 항상 끌기 시작 때의 값에서 계산한다.
            const { titleBox: base, titleOffset: from, titleZoom: zoom } = cover;
            const r = edgeResize(edge, dx, dy, rect, size, zoom, { minW: 8, minH: () => 3 }, leftAnchored);
            const box = r.w != null ? { ...base, w: r.w } : { ...base, h: r.h };
            setLiveBox({ id: 'title', box, offset: { x: clamp(from.x + (r.shiftX || 0), -100, 100), y: clamp(from.y + (r.shiftY || 0), -100, 100) } });
          }}
          onEnd={() => { if (liveBox?.box) onChange?.('titleBox', liveBox.box); if (liveBox?.offset) onChange?.('titleOffset', liveBox.offset); if (liveBox?.zoom) onChange?.('titleZoom', liveBox.zoom); setLiveBox(null); }}>
          {title}
        </CoverBox></div>
        <div className="album-cover__photo-slot"><div className="album-cover__photo-wrap">
          <div
            className={`album-cover__photo${canEdit ? ' is-editable' : ''}${moving ? ' is-moving' : ''}`}
            ref={canEdit ? ref : undefined}
            {...(canEdit ? handlers : {})}
            aria-label={canEdit ? '표지 사진. 꾹 누른 채 끌면 위치를 옮기고, 그냥 끌면 보이는 부분을 바꿀 수 있어요.' : undefined}
          >
            {photo
              ? <div className="album-editor__slot-image" style={cropStyle(crop)}>{renderPhoto(photo)}</div>
              : showEmpty && <span>표지 사진을 골라 주세요</span>}
          </div>
        </div></div>
        <small className="album-cover__tagline">함께 남긴 우리의 이야기</small>
      </div>
      {texts.map((item) => (
        <CoverBox key={item.id} className="album-cover__text" editable={editable} selected={selectedBox === item.id} onSelect={() => select(item.id)} label="추가 글상자. 끌어서 옮기고, 모서리 손잡이로 크기를 바꿔요."
          style={{ left: `${item.x}%`, top: `${item.y}%`, fontSize: `${item.size}cqw`, ...(itemFont(item) ? { fontFamily: itemFont(item).family, fontWeight: itemFont(item).weight } : {}), width: item.w == null ? undefined : `${item.w}cqw`, minHeight: item.h == null ? undefined : `${item.h}cqw` }}
          onMove={(dx, dy, rect) => { const base = cover.texts.find((t) => t.id === item.id); setLiveBox({ id: item.id, values: { x: clamp(base.x + (dx / rect.width) * 100, 0, 100), y: clamp(base.y + (dy / rect.height) * 100, 0, 100) } }); }}
          onResize={(ratio) => { const base = cover.texts.find((t) => t.id === item.id); setLiveBox({ id: item.id, values: { size: clamp(base.size * ratio, COVER_TEXT_SIZE.min, COVER_TEXT_SIZE.max) } }); }}
          onEdge={(edge, dx, dy, rect, size) => {
            const base = cover.texts.find((t) => t.id === item.id);
            const r = edgeResize(edge, dx, dy, rect, size, 1, { minW: 6, minH: () => 3 });
            const values = r.w != null ? { w: r.w, x: clamp(base.x + (r.shiftX / 100) * 100, 0, 100) } : { h: r.h, y: clamp(base.y + ((r.shiftY * rect.width) / rect.height), 0, 100) };
            setLiveBox({ id: item.id, values });
          }}
          onRemove={() => { commitTexts(cover.texts.filter((t) => t.id !== item.id)); setLiveBox(null); select(null); }}
          onEnd={() => { if (liveBox?.values) commitTexts(cover.texts.map((t) => (t.id === item.id ? { ...t, ...liveBox.values } : t))); setLiveBox(null); }}>
          {item.text || (editable ? '글 입력' : '')}
        </CoverBox>
      ))}
    </div>
  );
}
