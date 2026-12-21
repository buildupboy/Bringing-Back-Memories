// 사진첩 챕터 편집 도구 — 사진 복원 앨범의 페이지 편집과 같은 방식:
// 레이아웃 바꾸기, 사진을 다른 페이지로 옮기기(칸이 차 있으면 서로 바꾸기), 사진 빼기, 칸에 없는 사진을 칸에 넣기.
// 사진첩 화면 파일은 건드리지 않고, 사진첩이 쓰는 순수 함수(albumLayout.js)만 가져다 쓴다.
import { useState } from 'react';
import { ALBUM_LAYOUTS, changePageLayout, locatePhoto, moveAlbumPhoto, removeAlbumPhoto, replaceAlbumPhoto } from '../album/albumLayout.js';
import { PageCanvasView } from './IntegratedBookPageEditor.jsx';

const asAlbumPages = (pages) => pages.map((page, index) => ({ number: index + 1, layout: page.layout, slots: page.slots || [], boxes: page.boxes || [], texts: page.texts || [] }));

// 한 사진첩(item)의 사진 모음: 쪽에 놓인 사진 + 빼 둔 사진. 이미지는 한 벌만 가진다.
export const registryOf = (item, itemPages) => itemPages.reduce((all, page) => ({ ...all, ...(page.photos || {}) }), { ...(item?.content?.registry || {}) });

// 바뀐 쪽 구성을 책(draft)에 돌려 쓴다. 쪽마다 자기 칸의 사진 이미지만 들고 있게 다시 맞춘다.
export function writeAlbumPages(draft, itemId, nextPages) {
  const itemPages = draft.pages.filter((page) => page.itemId === itemId);
  const item = draft.items.find((entry) => entry.id === itemId);
  const registry = registryOf(item, itemPages);
  const byId = new Map(itemPages.map((page, index) => [page.id, nextPages[index]]));
  const pages = draft.pages.map((page) => {
    const next = byId.get(page.id);
    if (!next) return page;
    const photos = Object.fromEntries(next.slots.map((slot) => slot.photoId).filter((photoId) => photoId && registry[photoId]).map((photoId) => [photoId, registry[photoId]]));
    return { ...page, layout: next.layout, slots: next.slots, boxes: next.boxes || [], photos };
  });
  const items = draft.items.map((entry) => (entry.id === itemId ? { ...entry, content: { ...(entry.content || {}), source: 'album', registry } } : entry));
  return { ...draft, pages, items };
}

export default function IntegratedAlbumTools({ page, draft, setDraft, selectedSlot, setSelectedSlot, goToPage, setNotice }) {
  const [moveOpen, setMoveOpen] = useState(false);
  const [destPage, setDestPage] = useState(0);
  const [destSlot, setDestSlot] = useState(null);
  const itemPages = draft.pages.filter((entry) => entry.itemId === page.itemId && entry.type === 'albumpage');
  const item = draft.items.find((entry) => entry.id === page.itemId);
  const registry = registryOf(item, itemPages);
  const here = itemPages.findIndex((entry) => entry.id === page.id);
  const albumPages = asAlbumPages(itemPages);
  const slotIndex = Math.min(selectedSlot ?? 0, Math.max(0, (page.slots || []).length - 1));
  const apply = (result, message) => {
    if (result.error) { setNotice(result.error); return false; }
    setDraft((current) => writeAlbumPages(current, page.itemId, result.pages));
    if (message) setNotice(message);
    return true;
  };
  const unused = Object.keys(registry).filter((photoId) => !locatePhoto(albumPages, photoId));
  const target = itemPages[destPage];
  const targetPhoto = target && destSlot !== null ? target.slots?.[destSlot]?.photoId : null;
  const doMove = () => {
    if (destSlot === null) return;
    if (apply(moveAlbumPhoto(albumPages, { pageIndex: here, slotIndex }, { pageIndex: destPage, slotIndex: destSlot }), targetPhoto ? '두 페이지의 사진을 교환했어요.' : '사진을 옮겼어요.')) {
      setMoveOpen(false); setDestSlot(null);
      if (itemPages[destPage]) goToPage(itemPages[destPage].id);
    }
  };
  return <section className="integrated-book__album-tools" aria-label="사진첩 페이지 편집">
    <h4>사진첩 편집 · {here + 1}쪽</h4>
    <div className="integrated-book__album-layouts" role="group" aria-label="페이지 레이아웃">
      {ALBUM_LAYOUTS.map((layout) => <button type="button" key={layout.id} aria-pressed={page.layout === layout.id} onClick={() => apply(changePageLayout(albumPages, here, layout.id))}>{layout.label}</button>)}
    </div>
    <div className="integrated-book__album-actions">
      <button type="button" disabled={!page.slots?.[slotIndex]?.photoId} onClick={() => { setMoveOpen((open) => !open); setDestPage(here); setDestSlot(null); }}>선택한 사진 다른 페이지로 이동</button>
      <button type="button" disabled={!page.slots?.[slotIndex]?.photoId} onClick={() => apply(removeAlbumPhoto(albumPages, { pageIndex: here, slotIndex }), '사진을 칸에서 뺐어요. 아래 「칸에 없는 사진」에서 다시 넣을 수 있어요.')}>선택한 사진 빼기</button>
    </div>
    <p className="integrated-book__album-hint">사진 칸을 눌러 선택한 뒤 옮기거나 뺄 수 있어요.</p>
    {moveOpen && <div className="integrated-book__album-move">
      <strong>1. 어느 페이지로 옮길까요?</strong>
      <div className="integrated-book__album-pages">{itemPages.map((entry, index) => <button type="button" key={entry.id} aria-pressed={destPage === index} onClick={() => { setDestPage(index); setDestSlot(null); }}>{index + 1}</button>)}</div>
      <strong>2. {destPage + 1}페이지에서 놓을 칸을 눌러 주세요</strong>
      {target && <div className="integrated-book__album-move-canvas"><PageCanvasView page={target} ratio={1} selectedSlot={destSlot} onSlotClick={setDestSlot} /></div>}
      <button type="button" className="memory__primary" disabled={destSlot === null || (destPage === here && destSlot === slotIndex)} onClick={doMove}>{targetPhoto ? '서로 바꾸기' : '이 칸으로 옮기기'}</button>
    </div>}
    {unused.length > 0 && <div className="integrated-book__album-tray">
      <strong>칸에 없는 사진 {unused.length}장</strong>
      <p>누르면 지금 선택한 칸에 넣어요.</p>
      <div>{unused.map((photoId) => <button type="button" key={photoId} onClick={() => apply(replaceAlbumPhoto(albumPages, { pageIndex: here, slotIndex }, photoId), '사진을 칸에 넣었어요.')}><img src={registry[photoId]} alt="칸에 넣을 사진" /></button>)}</div>
    </div>}
  </section>;
}
