// 통합 책 페이지 편집 — 사진첩 페이지 편집(AlbumPageCanvas)과 같은 방식:
// 사진 칸은 끌어서 옮기고 모서리로 크기를 바꾸며, 글상자는 끌어서 옮기고 손잡이로 크기를 바꾼다.
// 사진첩 파일은 가져다 쓰기만 하고 수정하지 않는다.
import AlbumPageCanvas from '../album/AlbumPageCanvas.jsx';
import { COVER_FONTS } from '../album/albumCover.js';
import { changeSlotBox, PAGE_TEXT_LIMIT, PAGE_TEXT_MAX_LENGTH, PAGE_TEXT_SIZE, sanitizePageTexts, sanitizeSlotBox } from '../album/albumLayout.js';
import { PageEditorHistory } from '../album/AlbumEditorControls.jsx';

const DEFAULT_CROP = { scale: 1, x: 50, y: 50, fit: 'cover' };
const FONT_IDS = COVER_FONTS.map((font) => font.id);

// 통합 책의 쪽을 사진첩 쪽 모양으로 바꿔서 사진첩 캔버스에 넘긴다.
const toAlbumPage = (page) => (page.type === 'albumpage'
  ? { number: '', layout: page.layout || 'one', slots: page.slots || [], boxes: page.boxes || [], texts: page.texts || [] }
  : {
    number: '', layout: 'one',
    slots: page.type === 'photo' ? [{ photoId: page.id, crop: page.crop || DEFAULT_CROP }] : [],
    boxes: page.boxes || [], texts: page.texts || [],
  });
const toAlbumDraft = (page, ratio) => ({
  photos: page.type === 'albumpage'
    ? Object.entries(page.photos || {}).map(([photoId, url]) => ({ id: photoId, name: '사진', url }))
    : [{ id: page.id, name: page.title || '사진', url: page.image }],
  albumDesign: { paper: 'matte', size: ratio === 1 ? 'square' : 'portrait' },
  restoration: { targetIds: [] }, serverProjectId: null,
});

// 읽기 전용(미리보기)과 편집 둘 다 이 컴포넌트로 그린다. 편집용 콜백을 넘기면 끌기 손잡이가 켜진다.
export function PageCanvasView({ page, ratio, ...handlers }) {
  return <AlbumPageCanvas page={toAlbumPage(page)} draft={toAlbumDraft(page, ratio)} compact {...handlers} />;
}


export default function IntegratedBookPageEditor({ page, ratio, onChange, history, selectedSlot, setSelectedSlot, selectedText, setSelectedText, makeId, underlay = null }) {
  const texts = page.texts || [];
  const current = texts.find((item) => item.id === selectedText) || null;
  const canvasPage = page.type === 'photo' || page.type === 'albumpage'; // 사진을 놓은 쪽: 칸을 옮기고 크기를 바꿀 수 있다
  const setBoxFor = (index, box) => {
    if (page.type !== 'albumpage') return onChange({ boxes: [sanitizeSlotBox(box)] });
    const result = changeSlotBox([toAlbumPage(page)], 0, index, box);
    if (result.pages) onChange({ boxes: result.pages[0].boxes });
  };
  const setTexts = (next, key) => onChange({ texts: sanitizePageTexts(next, FONT_IDS) }, key);
  const addText = () => {
    if (texts.length >= PAGE_TEXT_LIMIT) return;
    const item = { id: makeId(), text: '글 입력', x: 50, y: 50, size: PAGE_TEXT_SIZE.default, font: null, w: null };
    setTexts([...texts, item]);
    setSelectedText(item.id);
  };
  return <div className="integrated-book__editor">
    <PageEditorHistory onUndo={history.undo} onRedo={history.redo} canUndo={history.canUndo} canRedo={history.canRedo} />
    <div className={`integrated-book__preview integrated-book__preview--${page.type} integrated-book__editor-canvas`} style={{ aspectRatio: ratio }}>
      {underlay}
      <div className={canvasPage ? 'integrated-book__editor-photo' : 'integrated-book__overlay'}>
        <PageCanvasView page={page} ratio={ratio} selectedSlot={selectedSlot} onSlotClick={canvasPage ? setSelectedSlot : null}
          onBoxChange={canvasPage ? setBoxFor : null}
          onBoxReset={canvasPage ? () => onChange({ boxes: [] }) : null}
          onTextsChange={(next) => setTexts(next)} selectedText={selectedText} onSelectText={setSelectedText} />
      </div>
    </div>
    <p className="integrated-book__editor-hint">{canvasPage ? '사진을 눌러 선택한 뒤 ✥ 이동 손잡이로 옮기고 모서리로 크기를 바꿔요. ' : ''}글상자는 끌어서 옮기고, 가장자리·모서리 손잡이로 크기를 바꿔요.</p>
    <div className="integrated-book__editor-actions"><button type="button" disabled={texts.length >= PAGE_TEXT_LIMIT} onClick={addText}>글상자 추가 ({texts.length}/{PAGE_TEXT_LIMIT})</button></div>
    {current && <div className="integrated-book__editor-text">
      <label>글 내용<textarea rows="2" maxLength={PAGE_TEXT_MAX_LENGTH} value={current.text} onChange={(e) => setTexts(texts.map((item) => (item.id === current.id ? { ...item, text: e.target.value } : item)), `text:${current.id}`)} /></label>
      <label>글씨체<select value={current.font || ''} onChange={(e) => setTexts(texts.map((item) => (item.id === current.id ? { ...item, font: e.target.value || null } : item)))}>
        <option value="">기본</option>{COVER_FONTS.map((font) => <option key={font.id} value={font.id}>{font.label}</option>)}</select></label>
    </div>}
  </div>;
}
