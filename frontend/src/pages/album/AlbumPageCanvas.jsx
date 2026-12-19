import { useState } from 'react';
import { getFinalPhotoVersion } from './albumRestoration.js';
import { useRestoredPhotos } from './albumRestored.js';
import { PhotoImage } from './AlbumStage2UI.jsx';
import { useSlotGestures } from './albumGestures.js';
import { getSlotQuality } from './albumQuality.js';
import { PAGE_TEXT_SIZE, SLOT_GUIDE_LINES, SLOT_MIN_SIZE, getAlbumPaper, getSlotBox, isSlotBoxCustom } from './albumLayout.js';
import { COVER_FONTS } from './albumCover.js';
import { TEX } from '../recipe/materials.js';
import './AlbumCover.css'; // 글상자 글씨체(웹 폰트)

const PAGE_TEXTURES = { matte: TEX.fine, textured: TEX.fiber };
const SNAP_DISTANCE = 2; // 기준선에 이만큼(%) 가까워지면 자석처럼 붙는다.
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const round1 = (value) => Math.round(value * 10) / 10;

export function AlbumPhotoVisual({ photo, draft }) {
  useRestoredPhotos(draft.serverProjectId, draft.restoration.targetIds.length > 0); // 복원본 주소가 도착하면 다시 그린다.
  if (!photo) return <span className="album-editor__missing">사진을 찾을 수 없어요</span>;
  const final = getFinalPhotoVersion(draft, photo.id);
  if (final.version === 'restored' && final.asset?.url) return <img src={final.asset.url} alt={photo.name} />;
  return <PhotoImage key={photo.id} photo={photo} />;
}

export function getAlbumCaption(draft, photoId) {
  const info = draft.photoInfo[photoId] || {};
  const voiceCaption = draft.recordings.find((recording) => recording.photoId === photoId && draft.transcripts[recording.id]?.useAsCaption && draft.transcripts[recording.id]?.text);
  return voiceCaption ? draft.transcripts[voiceCaption.id].text : info.title || '';
}

// 칸 안에서 사진이 보이는 방식. 확대·위치(x, y)와 맞춤(꽉 채우기/전체 보이기)을 CSS 값으로 바꾼다.
export function cropStyle(crop) {
  const x = crop?.x ?? 50;
  const y = crop?.y ?? 50;
  return { transform: `scale(${crop?.scale || 1})`, transformOrigin: `${x}% ${y}%`, '--fit': crop?.fit === 'contain' ? 'contain' : 'cover', '--pos': `${x}% ${y}%` };
}

export const pageTextFont = (item) => COVER_FONTS.find((font) => font.id === item.font) || COVER_FONTS[0];

// 손잡이·글상자를 끄는 동안 창 전체에서 포인터를 따라간다. 칸 교환 제스처로 이벤트가 번지지 않게 막는다.
function beginDrag(event, { onMove, onEnd }) {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  event.stopPropagation();
  event.preventDefault();
  const { pointerId, clientX: startX, clientY: startY } = event;
  let moved = false;
  const move = (next) => {
    if (next.pointerId !== pointerId) return;
    const dx = next.clientX - startX;
    const dy = next.clientY - startY;
    if (!moved && Math.hypot(dx, dy) < 3) return;
    moved = true;
    onMove(dx, dy);
  };
  const up = (next) => {
    if (next.pointerId !== pointerId) return;
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    onEnd(moved);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
}

// edges 중 기준선(lines)에 가장 가까운 것을 찾아 붙일 만큼의 차이를 돌려준다.
function snap(edges, lines) {
  let best = null;
  edges.forEach((edge) => lines.forEach((line) => {
    const delta = line - edge;
    if (Math.abs(delta) <= SNAP_DISTANCE && (!best || Math.abs(delta) < Math.abs(best.delta))) best = { delta, line };
  }));
  return best;
}

// 칸 상자를 옮기거나(mode: 'move') 모서리(tl·tr·bl·br)를 끌어 키운다. 단위는 사진 영역의 %.
function dragSlotBox(mode, start, dx, dy, linesX, linesY) {
  const guides = { x: [], y: [] };
  if (mode === 'move') {
    let x = clamp(start.x + dx, 0, 100 - start.w);
    let y = clamp(start.y + dy, 0, 100 - start.h);
    const sx = snap([x, x + start.w / 2, x + start.w], linesX);
    const sy = snap([y, y + start.h / 2, y + start.h], linesY);
    if (sx) { x = clamp(x + sx.delta, 0, 100 - start.w); guides.x.push(sx.line); }
    if (sy) { y = clamp(y + sy.delta, 0, 100 - start.h); guides.y.push(sy.line); }
    return { box: { ...start, x: round1(x), y: round1(y) }, guides };
  }
  let left = start.x;
  let right = start.x + start.w;
  let top = start.y;
  let bottom = start.y + start.h;
  const edge = (value, lines, list) => { const s = snap([value], lines); if (s) list.push(s.line); return s ? value + s.delta : value; };
  if (mode.includes('l')) left = clamp(edge(start.x + dx, linesX, guides.x), 0, right - SLOT_MIN_SIZE);
  if (mode.includes('r')) right = clamp(edge(start.x + start.w + dx, linesX, guides.x), left + SLOT_MIN_SIZE, 100);
  if (mode.includes('t')) top = clamp(edge(start.y + dy, linesY, guides.y), 0, bottom - SLOT_MIN_SIZE);
  if (mode.includes('b')) bottom = clamp(edge(start.y + start.h + dy, linesY, guides.y), top + SLOT_MIN_SIZE, 100);
  return { box: { x: round1(left), y: round1(top), w: round1(right - left), h: round1(bottom - top) }, guides };
}

// onSlotSwap 을 넘기면 사진을 끌어 다른 칸(빈 칸 포함)과 교환·이동할 수 있다. (편집 화면에서만 사용)
// onBoxChange·onTextsChange 를 넘기면 선택한 칸의 위치·크기와 페이지 글상자를 화면에서 바로 조정할 수 있다.
export default function AlbumPageCanvas({ page, draft, selectedSlot, onSlotClick, previewCrop, compact = false, onSlotSwap, markSlot = null, dropSlot = null, showQuality = false, onBoxChange = null, onBoxReset = null, onTextsChange = null, selectedText = null, onSelectText = null }) {
  const gesturesOn = Boolean(onSlotSwap);
  const { bind, drag } = useSlotGestures({ enabled: gesturesOn, onSlotSwap });
  const dragPhoto = drag ? draft.photos.find((item) => item.id === page.slots[drag.from]?.photoId) : null;
  const paper = getAlbumPaper(draft.albumDesign.paper);
  const [liveBox, setLiveBox] = useState(null); // { index, box } 끄는 동안의 칸 상자. 손을 떼면 저장한다.
  const [liveText, setLiveText] = useState(null); // { id, values }
  const [guides, setGuides] = useState(null); // { x: [], y: [], area: 'slots'|'page' }
  const boxEditable = Boolean(onBoxChange);
  const textEditable = Boolean(onTextsChange);
  const boxes = page.slots.map((_, index) => (liveBox?.index === index ? liveBox.box : getSlotBox(page, index)));
  const texts = (page.texts || []).map((item) => (liveText?.id === item.id ? { ...item, ...liveText.values } : item));

  const startBoxDrag = (index, mode) => (event) => {
    const area = event.currentTarget.closest('.album-editor__page-slots')?.getBoundingClientRect();
    if (!area?.width || !area.height) return;
    const start = getSlotBox(page, index);
    // 다른 칸의 가장자리에도 붙도록 기준선에 더한다.
    const others = page.slots.map((_, other) => other).filter((other) => other !== index).map((other) => getSlotBox(page, other));
    const linesX = [...SLOT_GUIDE_LINES, ...others.flatMap((box) => [box.x, box.x + box.w])];
    const linesY = [...SLOT_GUIDE_LINES, ...others.flatMap((box) => [box.y, box.y + box.h])];
    let latest = null;
    onSlotClick?.(index);
    beginDrag(event, {
      onMove: (dx, dy) => {
        const result = dragSlotBox(mode, start, (dx / area.width) * 100, (dy / area.height) * 100, linesX, linesY);
        latest = result.box;
        setLiveBox({ index, box: result.box });
        setGuides({ ...result.guides, area: 'slots' });
      },
      onEnd: (moved) => {
        setGuides(null);
        if (moved && latest) onBoxChange(index, latest);
        setLiveBox(null);
      },
    });
  };

  const startTextDrag = (item, mode) => (event) => {
    const area = event.currentTarget.closest('.album-editor__page-texts')?.getBoundingClientRect();
    if (!area?.width || !area.height) return;
    const element = event.currentTarget.closest('.album-editor__text');
    const startWidth = item.w ?? ((element?.getBoundingClientRect().width || 0) / area.width) * 100;
    let latest = null;
    onSelectText?.(item.id);
    beginDrag(event, {
      onMove: (dx, dy) => {
        const px = (dx / area.width) * 100;
        let values;
        let lines = { x: [], y: [] };
        if (mode === 'move') {
          let x = clamp(item.x + px, 0, 100);
          const s = snap([x], [50]);
          if (s) { x += s.delta; lines = { x: [50], y: [] }; }
          values = { x: round1(x), y: round1(clamp(item.y + (dy / area.height) * 100, 0, 100)) };
        } else if (mode === 'size') {
          values = { size: round1(clamp(item.size * (1 + (dx + dy) / 2 / (area.width * 0.4)), PAGE_TEXT_SIZE.min, PAGE_TEXT_SIZE.max)) };
        } else {
          // 왼쪽·오른쪽 변: 글상자 가운데는 그대로 두고 양쪽으로 똑같이 늘어난다.
          const sign = mode === 'r' ? 1 : -1;
          values = { w: round1(clamp(startWidth + sign * px * 2, 8, 100)) };
        }
        latest = values;
        setLiveText({ id: item.id, values });
        setGuides(lines.x.length ? { ...lines, area: 'page' } : null);
      },
      onEnd: (moved) => {
        setGuides(null);
        if (moved && latest) onTextsChange((page.texts || []).map((text) => (text.id === item.id ? { ...text, ...latest } : text)));
        setLiveText(null);
      },
    });
  };

  const guideLines = (area) => guides?.area === area && <>
    {guides.x.map((line) => <i key={`x${line}`} className="album-editor__guide is-x" style={{ left: `${line}%` }} />)}
    {guides.y.map((line) => <i key={`y${line}`} className="album-editor__guide is-y" style={{ top: `${line}%` }} />)}
  </>;

  return (
    <div className={`album-editor__page is-${page.layout} is-${draft.albumDesign.size}${compact ? ' is-compact' : ''}`} data-paper={paper.id} style={{ '--album-page-texture': PAGE_TEXTURES[paper.id] }} aria-label={`내지 ${page.number}페이지 · ${paper.label}`}
      onPointerDown={textEditable ? (event) => { if (!event.target.closest('.album-editor__text')) onSelectText?.(null); } : undefined}>
      <div className="album-editor__page-inner">
        <div className="album-editor__page-slots">
          {page.slots.map((slot, index) => {
            const photo = draft.photos.find((item) => item.id === slot.photoId);
            const crop = selectedSlot === index && previewCrop ? previewCrop : slot.crop;
            const box = boxes[index];
            const custom = liveBox?.index === index || isSlotBoxCustom(page, index);
            const selected = selectedSlot === index;
            const showHandles = boxEditable && selected && !selectedText;
            const Slot = onSlotClick ? 'button' : 'div';
            return <Slot key={index} type={onSlotClick ? 'button' : undefined} className={`album-editor__slot${selected ? ' is-selected' : ''}${!slot.photoId ? ' is-empty' : ''}${gesturesOn && slot.photoId ? ' is-gesture' : ''}${markSlot === index ? ' is-source' : ''}${dropSlot === index ? ' is-drop-target' : ''}${drag?.from === index ? ' is-dragging' : ''}${drag?.over === index ? ' is-drop-target' : ''}${liveBox?.index === index ? ' is-resizing' : ''}${box.y < 12 ? ' is-near-top' : ''}`}
              style={{ left: `${box.x}%`, top: `${box.y}%`, width: `${box.w}%`, height: `${box.h}%`, zIndex: showHandles ? page.slots.length + 1 : index + 1 }}
              {...bind(index, Boolean(slot.photoId))} onClick={onSlotClick ? () => onSlotClick(index) : undefined} aria-label={onSlotClick ? `${index + 1}번 위치, ${photo?.name || '빈 공간'}` : undefined}>
              {slot.photoId ? <><div className="album-editor__slot-frame"><div className="album-editor__slot-image" style={cropStyle(crop)}><AlbumPhotoVisual photo={photo} draft={draft} /></div></div></> : <span className="album-editor__empty-label">빈 공간</span>}{markSlot === index && <span className="album-editor__source-badge">옮길 사진</span>}{showQuality && slot.photoId && getSlotQuality(photo, { layout: page.layout, size: draft.albumDesign.size, crop, box: custom ? box : null }).level === 'low' && <span className="album-editor__quality-badge" title="인쇄하면 흐리게 보일 수 있어요">⚠ 해상도 낮음</span>}
              {showHandles && <>
                <span className="album-editor__box-tools">
                  <span className="album-editor__box-move" onPointerDown={startBoxDrag(index, 'move')} title="끌어서 칸 위치 옮기기" aria-hidden="true">✥ 이동</span>
                  {custom && onBoxReset && <span className="album-editor__box-reset" role="button" tabIndex={0} title="칸 크기·위치를 처음대로" aria-label="이 칸 크기·위치 초기화"
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={(event) => { event.stopPropagation(); onBoxReset(index); }}
                    onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); onBoxReset(index); } }}>↺ 초기화</span>}
                </span>
                {['tl', 'tr', 'bl', 'br'].map((corner) => <span key={corner} className={`album-editor__box-corner is-${corner}`} onPointerDown={startBoxDrag(index, corner)} aria-hidden="true" />)}
              </>}
            </Slot>;
          })}
          {guideLines('slots')}
        </div>
        <span className="album-editor__page-number">{page.number}</span>
      </div>
      {(texts.length > 0 || guides?.area === 'page') && <div className="album-editor__page-texts">
        {texts.map((item) => {
          const font = pageTextFont(item);
          const selected = textEditable && selectedText === item.id;
          return <div key={item.id} className={`album-editor__text${textEditable ? ' is-editable' : ''}${selected ? ' is-selected' : ''}`}
            style={{ left: `${item.x}%`, top: `${item.y}%`, fontSize: `${item.size}cqw`, fontFamily: font.family, fontWeight: font.weight, width: item.w == null ? undefined : `${item.w}cqw` }}
            onPointerDown={textEditable ? startTextDrag(item, 'move') : undefined}
            aria-label={textEditable ? '글상자. 끌어서 옮기고, 모서리 손잡이로 크기를 바꿔요.' : undefined}>
            {item.text || (textEditable ? '글 입력' : '')}
            {selected && <>
              {['l', 'r'].map((edge) => <span key={edge} className={`album-editor__text-edge is-${edge}`} onPointerDown={startTextDrag(item, edge)} aria-hidden="true" />)}
              <span className="album-editor__text-handle" onPointerDown={startTextDrag(item, 'size')} aria-hidden="true" />
              <button type="button" className="album-editor__text-remove" aria-label="이 글상자 삭제" onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => { event.stopPropagation(); onTextsChange((page.texts || []).filter((text) => text.id !== item.id)); onSelectText?.(null); }}>×</button>
            </>}
          </div>;
        })}
        {guideLines('page')}
      </div>}
      {drag && <div className="album-editor__ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true"><AlbumPhotoVisual photo={dragPhoto} draft={draft} /></div>}
    </div>
  );
}
