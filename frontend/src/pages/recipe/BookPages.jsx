// R-16 책 만들기: ① 사양 선택 · ② 자동 배치 미리보기(쪽 넘기기) · ③ 페이지 편집(템플릿·사진·글·QR·쪽 순서)
// 자동 배치한 내지는 사진과 글상자를 직접 편집할 수 있다.
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import BottomSheet from '../../components/common/BottomSheet.jsx';
import { PageEditorHistory, PageEditorNavigator } from '../album/AlbumEditorControls.jsx';
import AlbumFlowFrame, { AlbumButton } from '../album/AlbumFlowFrame.jsx';
import { SubtleButton } from '../album/AlbumStage2UI.jsx';
import { ALBUM_LAYOUTS } from '../album/albumLayout.js';
import BookPhotoEditor from './BookPhotoEditor.jsx';
import { BookReadingCanvas, BookViewMode, useBookReading } from './BookReading.jsx';
import { autoSpreads, blankSpread, COVER_INFO, kindLabel, PAPER_INFO, pageHeight, pageLabel, reflow, resolveSpreads, SIZE_RATIO, SpreadView, TEMPLATE_TEXT, uniqueStories, useBookData, useRecipeName, useRegisteredRecipes } from './BookSpread.jsx';
import { getBookFrames, TEXT_SCALE } from './bookCanvasLayout.js';
import { getBookPhotoCapacity, getBookPhotoSlots, resizeBookPhotoSlots, swapBookPhotoSlots } from './bookPhotoLayout.js';
import { BookRender, PaperRender } from './BookMaterials.jsx';
import { bookPageCursor, getBookReadingPosition } from './bookReading.js';
import { useRecipe } from './RecipeContext.jsx';
import { RECIPE_BOOK_TITLE, RecipeBookCover, RecipeBookCoverEditor, recipeCoverPhotoId } from './RecipeBookCover.jsx';
import RecipeBookPrice, { recipeBookPricingInput, useRecipeBookQrCounts } from './RecipeBookPrice.jsx';
import { useAddToCart } from '../cart/useAddToCart.js';
import { getBookQrsAt } from './RecipeQrImage.jsx';
import { BOOK_COVERS, BOOK_PAPERS, BOOK_SIZES, TEMPLATES } from './mock.js';
import { newId } from './persist.js';
import { RECIPE_HANDOFF_KEY, recipeHandoffItems } from './toIntegratedBook.js';
import { Body, Btn, Foot, Icon, RHeader, Screen } from './ui.jsx';

function Chooser({ label, options, value, onChange, render = (o) => o }) {
  return (
    <section>
      <p className="r-h3" style={{ marginBottom: 8 }}>{label}</p>
      <div className="r-chips">
        {options.map((o) => {
          const key = Array.isArray(o) ? o[0] : o;
          return (
            <button key={key} type="button" className={`r-chip ${value === key ? 'is-on' : ''}`} onClick={() => onChange(key)}>
              {render(o)}
            </button>
          );
        })}
      </div>
    </section>
  );
}

// 책 정보가 아직 없을 때(주소로 바로 들어온 경우) 보여 주는 안내
function NeedBook({ title, right, to, label }) {
  const navigate = useNavigate();
  return (
    <Screen>
      <RHeader title={title} right={right} />
      <Body><p className="r-lead">{label}</p></Body>
      <Foot><Btn onClick={() => navigate(to, { replace: true })}>{to.startsWith('/recipe/list') ? '레시피 고르러 가기' : '책 사양 고르기'}</Btn></Foot>
    </Screen>
  );
}

// 지금 책에 어느 쪽에 어떤 QR 이 있는지
function useQrAt() {
  const { registeredQrs: allQrs, qrPlaces, qrTitleOf, paid, qrStale, ackQr, setQrPlace } = useRecipe();
  const remapQrPlaces = (previous, next) => {
    const idByLabel = new Map(previous.map((spread, index) => [pageLabel(previous, index), spread.id]));
    const labelById = new Map(next.map((spread, index) => [spread.id, pageLabel(next, index)]));
    allQrs.forEach(({ id }) => {
      const current = qrPlaces[id];
      if (!current) return;
      const label = labelById.get(idByLabel.get(current)) ?? null;
      if (label !== current) setQrPlace(id, label);
    });
  };
  return { allQrs, qrPlaces, qrTitleOf, paid, qrStale, ackQr, remapQrPlaces, qrsAt: (label) => getBookQrsAt(label, qrPlaces, allQrs, qrTitleOf, paid) };
}

function BookPageFrame({ children, ...props }) {
  return <AlbumFlowFrame brand="RE · 레시피북" className="r-book-album" {...props}>{children}</AlbumFlowFrame>;
}

function BookPageNavigator({ reading, total, edit }) {
  return <PageEditorNavigator label={`${reading.label} / ${total}페이지`} hasPrevious={reading.hasPrevious} hasNext={reading.hasNext}
    onPrevious={() => reading.turn(-1)} onNext={() => reading.turn(1)} edit={edit} />;
}

function useBookPageHistory(reading) {
  const { book, setBook, qrPlaces, setQrPlace, bookHistory, setBookHistory } = useRecipe();
  const snapshot = { book, qrPlaces, page: reading.page };
  const remember = () => setBookHistory(({ past }) => ({ past: [...past.slice(-29), snapshot], future: [] }));
  const change = (redo) => {
    const { past, future } = bookHistory;
    const next = redo ? future[0] : past.at(-1);
    if (!next) return;
    setBookHistory(redo
      ? { past: [...past, snapshot], future: future.slice(1) }
      : { past: past.slice(0, -1), future: [snapshot, ...future] });
    setBook(next.book);
    new Set([...Object.keys(qrPlaces), ...Object.keys(next.qrPlaces)]).forEach((id) => setQrPlace(id, next.qrPlaces[id] ?? null));
    reading.setCursor(next.page);
  };
  return { remember, canUndo: bookHistory.past.length > 0, canRedo: bookHistory.future.length > 0, undo: () => change(false), redo: () => change(true) };
}

export function BookAllPages() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const { book } = useRecipe();
  const dataOf = useBookData();
  const { qrsAt } = useQrAt();
  const spreads = resolveSpreads(book.spreads ?? [], dataOf, book.size);
  const reading = useBookReading(spreads.length, bookPageCursor(state?.idx ?? 1, state?.side));
  const back = (idx, side) => navigate('/recipe/book/preview', { replace: true, state: { idx, side, backTo: state?.backTo } });
  if (!spreads.length) return <NeedBook title="전체 페이지 보기" to="/recipe/book/spec" label="먼저 책 사양을 골라 자동 배치를 해 주세요." />;
  return (
    <BookPageFrame title="전체 페이지 보기" intro="페이지를 선택하면 해당 내지로 이동해요." onBack={() => back(reading.spreadIndex, reading.side)}>
      <div className="album-editor__all-pages r-book-all-pages">
        {spreads.flatMap((spread, index) => {
          const data = dataOf(spread.recipe);
          // 보기 방식과 상관없이 표지, 내지 왼쪽, 내지 오른쪽을 한 쪽씩 따로 보여 준다
          const sides = index > 0 ? ['left', 'right'] : [undefined];
          return sides.map((side) => {
            const { label } = getBookReadingPosition(bookPageCursor(index, side), spreads.length, 'single');
            const current = index === reading.spreadIndex && (reading.mode !== 'single' || side === reading.side);
            return (
              <button type="button" key={`${spread.id}:${side ?? 'spread'}`} className={`album-editor__page-tile${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => back(index, side)}>
                <div className={spread.template === 'cover' ? 'r-book-cover-frame' : 'r-book-spread-frame'} style={spread.template === 'cover' ? { aspectRatio: SIZE_RATIO[book.size] ?? 1 } : undefined}><SpreadView spread={spread} data={data} book={book} side={side} qrs={qrsAt(pageLabel(spreads, index))} thumb watermark /></div>
                <strong>{label}</strong>
                {spread.recipe && <small>{[data.title, kindLabel(spread)].filter(Boolean).join(' · ')}</small>}
              </button>
            );
          });
        })}
      </div>
    </BookPageFrame>
  );
}

// 재질 고르기: 실제로 그려 본 모습(질감·광택)과 한 줄 설명을 카드로 보여 준다
function MaterialPicker({ label, options, value, onChange, swatch, info, names = {} }) {
  return (
    <section>
      <p className="r-h3" style={{ marginBottom: 8 }}>{label}</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }} role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button
            key={o}
            type="button"
            role="radio"
            aria-checked={value === o}
            onClick={() => onChange(o)}
            style={{ textAlign: 'center', padding: 8, borderRadius: 12, background: 'var(--surface)', border: value === o ? '2px solid var(--r-dark)' : '1px solid var(--r-line)', display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'center' }}
          >
            <div style={{ width: '100%', maxWidth: 84 }}>{swatch(o)}</div>
            <b style={{ fontSize: 13 }}>{names[o] ?? o}</b>
            <span className="r-small" style={{ fontSize: 11, lineHeight: 1.35 }}>{info[o].desc}</span>
          </button>
        ))}
      </div>
      {info[value]?.note && <p className="r-small" style={{ marginTop: 6 }}>{names[value] ?? value} · {info[value].note}</p>}
    </section>
  );
}

/* ---------- ① ---------- */
export function BookSpecPage() {
  const navigate = useNavigate();
  const { book, setBook, bookPick, setQrPlace, setBookHistory } = useRecipe();
  const dataOf = useBookData();
  const { allQrs } = useQrAt();
  // 책에는 목록(분류) 순서대로 들어간다
  const keys = useRegisteredRecipes().flatMap((g) => g.items.map((r) => r.key)).filter((k) => bookPick.includes(k));
  const coverLibrary = dataOf().photoLibrary;
  const set = (patch) => setBook((b) => ({ ...b, ...patch }));
  // 예상 쪽수: 표지 + 레시피마다 (기본 한 펼침면 + 이야기·메모가 있으면 한 펼침면씩)
  const opts = book.opts ?? { stories: true, memo: true };
  const est = autoSpreads(keys, dataOf, book.size, opts);
  const cur = keys.includes('cur') ? dataOf('cur') : null;
  const storyCount = cur ? uniqueStories(cur.stories).length : 0;
  const hasMemo = Boolean(cur?.memo);
  const qrCounts = useRecipeBookQrCounts((qr) => keys.includes(qr.recipe ?? 'cur'));

  // 속지 재질을 실제 쪽에 입혀 보여 주려고, 자동 배치한 첫 레시피 쪽을 하나 뽑아 둔다
  const resolved = resolveSpreads(est, dataOf, book.size);
  const pricingInput = recipeBookPricingInput(book, resolved, qrCounts);
  const firstSpread = resolved.find((x) => x.template !== 'cover' && x.template !== 'cont');
  const firstData = firstSpread?.recipe ? dataOf(firstSpread.recipe) : null;

  if (!keys.length) return <NeedBook title="책 사양" right="1 / 3" to="/recipe/list?pick=1" label="책에 넣을 레시피를 먼저 골라 주세요." />;

  const build = () => {
    if (book.spreads?.length && !window.confirm('편집한 쪽을 초기화하고 새로 자동 배치할까요?')) return;
    const spreads = autoSpreads(keys, dataOf, book.size, opts);
    setBookHistory({ past: [], future: [] });
    setBook((b) => ({ ...b, title: b.title.trim() || RECIPE_BOOK_TITLE, spreads }));
    // QR 은 처음에 지금 만들던 레시피의 첫 쪽에 넣어 둔다. 다른 쪽으로 옮기는 건 페이지 편집에서.
    allQrs.forEach((q) => {
      const first = spreads.findIndex((s) => s.recipe === (q.recipe ?? 'cur'));
      setQrPlace(q.id, first > 0 ? pageLabel(spreads, first) : null);
    });
    navigate('/recipe/book/preview', { state: { idx: Math.min(1, spreads.length - 1), backTo: '/recipe/book/spec' } });
  };

  return (
    <Screen>
      <RHeader title="책 사양" right="1 / 3" onLeft={() => navigate('/recipe/list?pick=1')} />
      <Body>
        <h2 className="r-h1">어떤 책으로 만들까요?</h2>
        {/* 고른 크기·표지 종류가 그대로 적용된 책 위에 표지 디자인을 보여 준다 */}
        <div className="r-spec-preview">
          <BookRender book={book} width={190} angle={16} front={<div className="r-cover-fill"><RecipeBookCover book={book} library={coverLibrary} compact /></div>} />
        </div>
        <div style={{ textAlign: 'center' }}>
          <b>{book.size} · {book.cover}</b>
          <p className="r-small">레시피 {keys.length}개 · 내지 약 {pricingInput.recipeSpec.pageCount}쪽</p>
        </div>
        <section>
          <label className="r-h3" htmlFor="book-title">책 제목</label>
          <input id="book-title" className="r-field" style={{ marginTop: 6 }} maxLength={60} placeholder="예) 할머니의 손맛" value={book.title} onChange={(e) => set({ title: e.target.value })} />
        </section>
        {(storyCount > 0 || hasMemo) && (
          <section className="r-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <p className="r-h3">레시피 말고 책에 함께 넣을 쪽</p>
            {storyCount > 0 && (
              <label className="r-check">
                <input type="checkbox" checked={opts.stories} onChange={(e) => set({ opts: { ...opts, stories: e.target.checked } })} />
                <span><b>가족 이야기 {storyCount}개</b><br /><span className="r-small">이야기마다 한 쪽씩 들어가요</span></span>
              </label>
            )}
            {hasMemo && (
              <label className="r-check">
                <input type="checkbox" checked={opts.memo} onChange={(e) => set({ opts: { ...opts, memo: e.target.checked } })} />
                <span><b>손글씨 메모 원본</b><br /><span className="r-small">메모 사진을 한 쪽에 크게 넣어요</span></span>
              </label>
            )}
          </section>
        )}
        <Chooser label="크기" options={BOOK_SIZES} value={book.size} onChange={(v) => set({ size: v })} render={([n, d]) => `${n} ${d}`} />
        <MaterialPicker
          label="표지 종류"
          options={BOOK_COVERS}
          value={book.cover}
          onChange={(v) => set({ cover: v })}
          info={COVER_INFO}
          names={{ '천 표지': '린넨' }}
          swatch={(o) => <BookRender book={{ ...book, cover: o }} width={66} angle={32} />}
        />
        <MaterialPicker label="속지" options={BOOK_PAPERS} value={book.paper} onChange={(v) => set({ paper: v })} info={PAPER_INFO}
          names={{ 유광: '반광', '미색 종이': '텍스처' }} swatch={(o) => <PaperRender paper={o} />} />
        <RecipeBookPrice input={pricingInput} />
        {firstSpread && (
          <section>
            <p className="r-h3" style={{ marginBottom: 8 }}>내지 미리보기</p>
            <SpreadView spread={firstSpread} data={firstData} book={book} />
          </section>
        )}
        <p className="r-small">제목·사진은 다음에 수정할 수 있어요.</p>
      </Body>
      <Foot note="판형·종이는 인쇄 업체 사양에 맞춰 확정돼요">
        {book.spreads?.length > 0 && <Btn kind="line" onClick={() => navigate('/recipe/book/preview', { state: { backTo: '/recipe/book/spec' } })}>현재 책 미리보기</Btn>}
        <Btn onClick={build}>이 사양으로 자동 배치하기</Btn>
      </Foot>
    </Screen>
  );
}

/* ---------- ② ---------- */
export function BookPreviewPage() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const { book, setBook, embedded } = useRecipe();
  const dataOf = useBookData();
  const { qrsAt, paid, allQrs, qrStale, qrTitleOf, remapQrPlaces } = useQrAt();
  const raw = book.spreads ?? [];
  const spreads = resolveSpreads(raw, dataOf, book.size); // 글이 넘치면 이어지는 쪽까지 계산된 값
  const reading = useBookReading(spreads.length, bookPageCursor(state?.idx ?? 1, state?.side));
  const history = useBookPageHistory(reading);
  const [message, setMessage] = useState('');
  const at = reading.spreadIndex;

  // 레시피 내용이 바뀌었을 수 있으니 들어올 때 한 번 이어지는 쪽 수를 다시 맞춘다
  useEffect(() => {
    if (!raw.length) return;
    const next = reflow(raw, dataOf, book.size);
    if (next.map((x) => x.id).join() !== raw.map((x) => x.id).join()) {
      remapQrPlaces(raw, next);
      setBook((b) => ({ ...b, spreads: next }));
      const nextIndex = next.findIndex((spread) => spread.id === raw[at]?.id);
      if (nextIndex >= 0) reading.setCursor(bookPageCursor(nextIndex, reading.side));
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!spreads.length) return <NeedBook title="미리보기" right="2 / 3" to="/recipe/book/spec" label="먼저 책 사양을 골라 자동 배치를 해 주세요." />;

  const cur = spreads[at];
  const label = pageLabel(spreads, at);
  const total = spreads.length * 2;
  const data = dataOf(cur.recipe);
  const slots = getBookPhotoSlots(cur, data);
  const backTo = state?.backTo === '/recipe/book/spec' ? '/recipe/book/spec' : '/recipe/list';
  const pageState = { idx: at, side: reading.side, backTo };
  const swapSlots = (from, to) => {
    const result = swapBookPhotoSlots(raw, { id: cur.id, slot: from }, { id: cur.id, slot: to }, dataOf);
    if (!result) return;
    history.remember();
    setBook((current) => ({ ...current, spreads: result.spreads }));
    setMessage(result.swapped ? '두 사진의 위치를 바꿨어요.' : '사진을 옮겼어요.');
  };

  return (
    <BookPageFrame title="우리 가족의 레시피북이 완성되고 있어요" intro="자동 배치된 내지 페이지를 넘겨 보며 필요한 곳을 고쳐 주세요."
      onBack={() => navigate(backTo)} footer={embedded ? <AlbumButton onClick={embedded.onDone}>이 챕터 편집 완료</AlbumButton> : <AlbumButton onClick={() => navigate('/recipe/book/edit?cart=1', { state: { ...pageState, idx: 0, coverReturn: pageState } })}>책 구성 확정</AlbumButton>}>
      <PageEditorHistory canUndo={history.canUndo} canRedo={history.canRedo} onUndo={() => { history.undo(); setMessage('편집을 되돌렸어요.'); }} onRedo={() => { history.redo(); setMessage('편집을 다시 적용했어요.'); }} />
      <BookViewMode mode={reading.mode} onChange={reading.setMode} />
      <BookReadingCanvas spread={cur} data={data} book={book} side={reading.side} onTurn={reading.turn} onPhotoSwap={swapSlots} qrs={qrsAt(label)} watermark showPaper />
      {at > 0 && <>
        {slots.length > 1 && <p className="album-editor__gesture-hint">같은 페이지의 사진은 다른 칸으로 끌어 옮길 수 있어요. 터치에서는 사진을 길게 누른 뒤 끌어 주세요. 자세한 작업은 ‘이 페이지 편집’에서 할 수 있어요.</p>}
        <details className="album-editor__photo-details">
          <summary>이 페이지의 사진 정보</summary>
          <div>
            {slots.some(Boolean) ? slots.map((slot, i) => slot && (
              <article key={i}><strong>{data.photoLibrary.find((photo) => photo.id === slot.id)?.label ?? '사진'}</strong><small>{i + 1}번 칸</small></article>
            )) : <p className="album-stage__muted">이 페이지에 배치한 사진이 없어요.</p>}
            <SubtleButton onClick={() => navigate('/recipe/book/edit', { state: { ...pageState, addPhoto: true } })}>＋ 사진 추가하기</SubtleButton>
          </div>
        </details>
      </>}
      <BookPageNavigator reading={reading} total={total} />
      <div className="album-stage__actions">
        <SubtleButton onClick={() => navigate('/recipe/book/pages', { state: pageState })}>전체 페이지 보기</SubtleButton>
        <SubtleButton onClick={() => navigate('/recipe/book/edit', { state: pageState })}>{at === 0 ? '표지 편집' : '이 페이지 편집'}</SubtleButton>
      </div>
      {!paid && allQrs.length > 0 && <p className="album-flow__note">책 속 QR은 결제한 뒤에 열려요.</p>}
      {allQrs.some(qrStale) && <p className="album-editor__warning" role="alert">레시피가 수정된 QR을 확인해 주세요. {allQrs.filter(qrStale).map(qrTitleOf).join(', ')}</p>}
      {message && <p className="album-flow__notice" role="status">{message}</p>}
    </BookPageFrame>
  );
}

/* ---------- ③ ---------- */
const TABS = [['글', '글상자'], ['QR', 'QR'], ['쪽', '페이지 순서']];
const SLOT_TAB = { photo: '사진', text: '글', qr: 'QR' };

// 머리 쪽 + 그 쪽에서 이어지는 쪽들을 한 묶음으로 본다. (표지는 따로)
function groupsOf(spreads) {
  const out = [];
  spreads.forEach((s, i) => {
    if (s.template === 'cont' && out.length) out[out.length - 1].push(i);
    else out.push([i]);
  });
  return out;
}

export function BookEditPage() {
  const navigate = useNavigate();
  const { state, search } = useLocation();
  const finalizeCover = new URLSearchParams(search).get('cart') === '1';
  const cart = useAddToCart();
  const { book, setBook, setQrPlace, addExtraPhoto, setBookReturn, pending, embedded, recipeName, ingredients, steps, servings, writtenText } = useRecipe();
  const dataOf = useBookData();
  const recipeNameOf = useRecipeName();
  const { allQrs, qrPlaces, qrTitleOf, qrsAt, qrStale, ackQr, remapQrPlaces } = useQrAt();
  const raw = book.spreads ?? [];
  useEffect(() => { setBookReturn(null); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const spreads = resolveSpreads(raw, dataOf, book.size);
  const reading = useBookReading(spreads.length, bookPageCursor(finalizeCover ? 0 : state?.idx ?? 1, state?.tab === 'QR' ? 'right' : state?.side));
  const printablePages = new Set(spreads.flatMap((spread, index) => ['cover', 'cont'].includes(spread.template) ? [] : [pageLabel(spreads, index)]));
  const qrCounts = useRecipeBookQrCounts((qr) => printablePages.has(qrPlaces[qr.id]));
  const history = useBookPageHistory(reading);
  const at = reading.spreadIndex;
  const selectPage = (index, side) => reading.setCursor(bookPageCursor(index, side));
  const [tab, setTab] = useState(state?.tab ?? '사진');
  const [leaveAsk, setLeaveAsk] = useState(false);
  const [moved, setMoved] = useState(''); // 방금 한 작업 결과 ("계란말이를 4–5쪽으로 옮겼어요", "QR을 만들어 이 쪽에 넣었어요")
  const [clip, setClip] = useState(null); // 복사·잘라낸 글
  const [freePlacement, setFreePlacement] = useState(false);
  const [trayDropTarget, setTrayDropTarget] = useState(null);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [textSelection, setTextSelection] = useState(null);

  // 들어올 때 한 번, 이어지는 쪽 수를 다시 맞춘다
  useEffect(() => {
    if (!raw.length) return;
    const next = reflow(raw, dataOf, book.size);
    if (next.map((x) => x.id).join() !== raw.map((x) => x.id).join()) {
      remapQrPlaces(raw, next);
      setBook((b) => ({ ...b, spreads: next }));
      const nextIndex = next.findIndex((spread) => spread.id === raw[at]?.id);
      if (nextIndex >= 0) selectPage(nextIndex, reading.side);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!state?.addPhoto) return undefined;
    // '사진 추가하기'로 들어오면 사진 트레이로 바로 내려 준다
    const t = setTimeout(() => document.querySelector('.album-editor__tray')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 250);
    setMoved('아래 ‘＋ 기기에서 사진 추가’를 눌러 사진을 넣어 주세요');
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!state?.placed) return;
    const q = allQrs.find((x) => x.id === state.placed);
    if (q) setMoved(`‘${qrTitleOf(q)}’ QR을 만들어 ${pageLabel(raw, at)}에 넣었어요`);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!raw.length) return <NeedBook title="페이지 편집" to="/recipe/book/spec" label="먼저 책 사양을 골라 자동 배치를 해 주세요." />;

  const cur = spreads[at];
  const isCover = cur.template === 'cover';
  const isCont = cur.template === 'cont';
  const d = dataOf(cur.recipe);
  const label = pageLabel(spreads, at);
  const unplaced = allQrs.filter((q) => !qrPlaces[q.id]);
  const nameOf = (s) => (s.recipe ? dataOf(s.recipe).title : '표지');
  const { remember } = history;
  const changeHistory = (redo) => {
    if (redo) history.redo();
    else history.undo();
    setPhotoIndex(0);
    setMoved(redo ? '다시 실행했어요' : '실행을 취소했어요');
  };

  // 쪽 순서·개수가 바뀌면 QR 이 가리키는 쪽 이름도 같이 옮긴다
  const commit = (next) => {
    remember();
    remapQrPlaces(raw, next);
    setBook((b) => ({ ...b, spreads: next }));
  };
  // 이 쪽의 값을 바꾸고, 글 양이 달라졌을 수 있으니 이어지는 쪽도 다시 맞춘다
  const update = (patch) => {
    const next = reflow(raw.map((s) => (s.id === cur.id ? { ...s, ...patch } : s)), dataOf, book.size);
    commit(next);
    selectPage(next.findIndex((s) => s.id === cur.id), reading.side);
  };

  const groups = groupsOf(raw);
  const rawIndex = raw.findIndex((s) => s.id === cur.id);
  const gi = groups.findIndex((g) => g.includes(rawIndex));
  const group = groups[gi] ?? [at];
  const headIdx = group[0];
  // 머리 쪽과 이어지는 쪽을 한 덩어리로 앞뒤로 옮긴다 (표지는 맨 앞에 고정)
  const move = (dir) => {
    const gj = gi + dir;
    if (gj < 1 || gj >= groups.length) return;
    const next = [...groups];
    [next[gi], next[gj]] = [next[gj], next[gi]];
    const flat = next.flat().map((i) => raw[i]);
    commit(flat);
    const newIdx = flat.findIndex((s) => s.id === raw[headIdx].id);
    selectPage(newIdx, reading.side);
    setMoved(`‘${nameOf(raw[headIdx])}’ 쪽을 ${pageLabel(flat, newIdx)}으로 옮겼어요 (이어지는 쪽도 함께)`);
  };
  const removeSpread = () => {
    if (!window.confirm(`${nameOf(raw[headIdx])} ${pageLabel(raw, headIdx)}을(를) 책에서 뺄까요?`)) return;
    const ids = new Set(group.map((i) => raw[i].id));
    const next = raw.filter((s) => !ids.has(s.id));
    commit(next);
    selectPage(Math.min(headIdx, next.length - 1));
    setMoved(`‘${nameOf(raw[headIdx])}’ 쪽을 책에서 뺐어요`);
  };
  const addSpread = () => {
    const next = [...raw];
    const add = blankSpread(cur.recipe, 'photo');
    next.splice(group.at(-1) + 1, 0, add);
    const re = reflow(next, dataOf, book.size);
    commit(re);
    const newIdx = re.findIndex((s) => s.id === add.id);
    selectPage(newIdx);
    setMoved(`‘${nameOf(add)}’ 쪽을 ${pageLabel(re, newIdx)}에 추가했어요`);
  };

  const changeLayout = (template, photoLayout) => {
    const next = { ...cur, template, photoLayout };
    const text = template === cur.template ? cur.text : { ...cur.text, mode: TEMPLATE_TEXT[template] };
    const extraIds = new Set((cur.textBoxes ?? []).map(({ id }) => id));
    const boxFrames = Object.fromEntries(Object.entries(cur.boxFrames ?? {}).filter(([id]) =>
      extraIds.has(id) || (template === cur.template && id.startsWith('text:')),
    ));
    update({ template, photoLayout, text, boxFrames, photoSlots: resizeBookPhotoSlots(cur, next, d) });
    setPhotoIndex(0);
    if (getBookPhotoCapacity(next) < getBookPhotoCapacity(cur)) setMoved('빠진 사진은 사진 트레이에서 다시 고를 수 있어요.');
  };
  const swapPhotos = (source, destination) => {
    const result = swapBookPhotoSlots(raw, source, destination, dataOf);
    if (!result) return;
    commit(result.spreads);
    setMoved(result.swapped ? '두 사진의 위치를 바꿨어요.' : '사진을 옮겼어요.');
  };
  const goPreview = () => navigate('/recipe/book/preview', { state: { idx: at, side: reading.side, backTo: state?.backTo } });
  const finish = () => (unplaced.length ? setLeaveAsk(true) : goPreview());

  if (isCover) {
    const pricingInput = recipeBookPricingInput(book, spreads, qrCounts);
    const needsMeasureCheck = finalizeCover && pending.length > 0 && spreads.some((spread) => spread.recipe === 'cur');
    const back = () => navigate('/recipe/book/preview', { state: state?.coverReturn ?? { idx: 0, backTo: state?.backTo } });
    const completeCover = () => {
      const title = book.title.trim() || RECIPE_BOOK_TITLE;
      setBook((current) => ({ ...current, title, coverPhotoId: recipeCoverPhotoId(current, d.photoLibrary) }));
      if (finalizeCover) cart.add({ productType: 'recipebook', deliveryType: 'print', quantity: 1, title, ...pricingInput });
      else goPreview();
    };
    // 레시피북을 다 만든 뒤: 이 책의 레시피를 통합 책에 담고 사진첩·서간집도 이어서 추가한다
    const goIntegrated = () => {
      const items = recipeHandoffItems(spreads, { recipeName, ingredients, steps, servings, writtenText });
      if (!items.length) return;
      try { sessionStorage.setItem(RECIPE_HANDOFF_KEY, JSON.stringify({ items })); } catch { return; }
      navigate('/make/book');
    };
    const updateCover = (updater) => {
      remember();
      setBook(updater);
    };
    return (
      <BookPageFrame title="우리만의 레시피북을 꾸며볼까요?" intro="표지 스타일, 제목 글씨체, 사진을 골라 나만의 표지를 만들어 보세요."
        onBack={back} footer={<AlbumButton disabled={cart.pending || needsMeasureCheck || (finalizeCover && !pricingInput.recipeSpec.pageCount)} onClick={completeCover}>
          {finalizeCover ? cart.pending ? '담는 중…' : '장바구니 담기' : '표지 디자인 완료'}
        </AlbumButton>}>
        <PageEditorHistory canUndo={history.canUndo} canRedo={history.canRedo} onUndo={history.undo} onRedo={history.redo} />
        <RecipeBookCoverEditor book={book} library={d.photoLibrary} setCover={updateCover} addPhoto={addExtraPhoto} />
        {finalizeCover && <RecipeBookPrice input={pricingInput} />}
        {finalizeCover && !embedded && <SubtleButton onClick={goIntegrated}>다른 것도 추가해 한 권으로 만들기</SubtleButton>}
        {needsMeasureCheck && <div className="album-editor__warning">
          <p>확인할 계량이 {pending.length}개 남았어요.</p>
          <SubtleButton onClick={() => navigate('/recipe/result')}>계량 확인하기</SubtleButton>
        </div>}
        {cart.error && <p className="album-stage__error" role="alert">{cart.error}</p>}
      </BookPageFrame>
    );
  }
  const selectedPhoto = Math.min(photoIndex, Math.max(0, getBookPhotoCapacity(cur) - 1));
  const textBoxes = cur.textBoxes ?? [];
  const activeQrs = qrsAt(label);
  const { text: builtInText, photos } = getBookFrames(cur, pageHeight(book.size), activeQrs.length > 0);
  const photoFrame = { ...photos[selectedPhoto]?.frame, ...cur.boxFrames?.[`photo:${selectedPhoto}`] };
  const primaryTextSide = reading.side ?? (cur.template === 'quote' ? 'left' : 'right');
  const storedText = textSelection?.spreadId === cur.id && (!reading.side || textSelection.side === reading.side) ? textSelection : null;
  const hiddenText = cur.hiddenText ?? {};
  const selectedText = storedText && !hiddenText[storedText.id] && (textBoxes.some((box) => box.id === storedText.id) || ((storedText.id === `text:${storedText.side}` || storedText.id === `text:${storedText.side}:steps`) && builtInText[storedText.side]))
    ? storedText.id
    : builtInText[primaryTextSide] && !hiddenText[`text:${primaryTextSide}`] ? `text:${primaryTextSide}` : textBoxes.find((box) => box.side === primaryTextSide && !hiddenText[box.id])?.id;
  const selectedExtra = textBoxes.find((box) => box.id === selectedText);
  const onSlot = (slot, id, side) => {
    setTab(SLOT_TAB[slot]);
    if (slot === 'photo') setPhotoIndex(id);
    if (slot === 'text') setTextSelection({ spreadId: cur.id, id, side });
  };
  const changeFrame = (id, patch) => update({ boxFrames: { ...cur.boxFrames, [id]: { ...cur.boxFrames?.[id], ...patch } } });
  const resetFrame = (id) => {
    const next = { ...cur.boxFrames };
    delete next[id];
    update({ boxFrames: next });
  };
  const addText = (side, text = '') => {
    const id = newId('text-');
    const offset = textBoxes.filter((box) => box.side === side).length % 5;
    update({
      textBoxes: [...textBoxes, { id, side, text }],
      boxFrames: { ...cur.boxFrames, [id]: { x: 18 + offset * 2, y: 68 - offset * 5 } },
    });
    onSlot('text', id, side);
  };
  const removeText = (id) => {
    const next = { ...cur.boxFrames };
    delete next[id];
    update({ textBoxes: textBoxes.filter((box) => box.id !== id), boxFrames: next });
    setTextSelection(null);
  };
  // 글상자의 글을 그대로 글자로 뽑는다 (복사·잘라내기용)
  const plainOf = (id) => {
    const extra = textBoxes.find((box) => box.id === id);
    if (extra) return extra.text;
    const m = String(id).match(/^text:(left|right)(:steps)?$/);
    const part = m && (m[1] === 'left' ? cur.flow?.L : cur.flow?.R);
    if (!part) return '';
    if (part.prose !== undefined) return part.prose;
    const ing = part.ing.map((x) => `${x.name} ${x.amount ?? ''}`.trim()).join('\n');
    const steps = part.steps.map((x) => `${x.n}. ${x.t}`).join('\n');
    const split = part.ing.length > 0 && part.steps.length > 0 && cur.template !== 'quote';
    if (m[2]) return steps;
    return [part.title ? d?.title : '', split ? ing : [ing, steps].filter(Boolean).join('\n')].filter(Boolean).join('\n');
  };
  const selSide = selectedExtra?.side ?? (String(selectedText ?? '').match(/^text:(left|right)/)?.[1]) ?? reading.side ?? 'right';
  const copySel = () => { setClip(plainOf(selectedText)); setMoved('글을 복사했어요. 붙여넣기를 누르면 새 글상자로 들어가요'); };
  const eraseSel = () => {
    if (selectedExtra) removeText(selectedText);
    else update({ hiddenText: { ...hiddenText, [selectedText]: true } });
    setTextSelection(null);
  };
  const cutSel = () => { setClip(plainOf(selectedText)); eraseSel(); setMoved('글을 잘라냈어요. 붙여넣기를 누르면 다시 넣을 수 있어요'); };
  const chooseTab = (next) => {
    setTab(next);
    if (reading.mode !== 'single' || isCont) return;
    if (next === '사진') selectPage(at, cur.template === 'quote' ? 'right' : 'left');
    if (next === 'QR') selectPage(at, 'right');
  };
  const openQrTab = () => {
    if (isCont && headIdx > 0) selectPage(headIdx, 'right');
    chooseTab('QR');
  };
  const slotOf = tab === '사진' ? `photo:${selectedPhoto}` : tab === '글' ? selectedText : tab === 'QR' ? 'qr' : null;
  const go = (index, side) => { selectPage(index, side); setPhotoIndex(0); setMoved(''); };
  const editReading = { ...reading, turn: (direction) => { reading.turn(direction); setPhotoIndex(0); setMoved(''); } };
  const placeQr = (id, page) => { remember(); setQrPlace(id, page); };
  const visibleTabs = isCont ? TABS.filter(([t]) => t === '글' || t === '쪽') : TABS;
  const activeTab = isCont && tab !== '글' ? '쪽' : tab;

  return (
    <>
    <BookPageFrame title={`${reading.label} 편집`}
      intro="사진을 선택해 배치와 표시 위치를 조정해 주세요."
      onBack={goPreview} footer={<AlbumButton onClick={finish}>편집 저장하고 미리보기</AlbumButton>}>
        <PageEditorHistory canUndo={history.canUndo} canRedo={history.canRedo} onUndo={() => changeHistory(false)} onRedo={() => changeHistory(true)} />
        <BookViewMode mode={reading.mode} onChange={reading.setMode} />
        <div className="album-editor__book">
          <div className={reading.side ? 'r-book-single-frame' : 'r-book-spread-frame'}>
            <SpreadView key={cur.id} spread={cur} data={d} book={book} side={reading.side} edit sel={slotOf} onSlot={onSlot} qrs={activeQrs} trayDropTarget={trayDropTarget}
              onBoxChange={freePlacement ? changeFrame : undefined}
              onPhotoSwap={freePlacement || isCont ? undefined : (from, to) => {
                swapPhotos({ id: cur.id, slot: from }, { id: cur.id, slot: to });
                onSlot('photo', to);
              }} />
          </div>
        </div>
        <div className="r-book-edit-panel">
          <p className="album-editor__gesture-hint">{freePlacement
            ? '상자를 끌어 옮기고 모서리 손잡이로 크기를 조절하세요.'
            : isCont ? '글상자를 옮기려면 자유 배치를 선택해 주세요.' : '사진을 끌어서 다른 칸이나 빈 칸으로 옮길 수 있어요. 터치에서는 사진을 길게 누른 뒤 끌어 주세요.'}</p>
          <div className="album-stage__actions">
            <SubtleButton aria-pressed={freePlacement} onClick={() => setFreePlacement(!freePlacement)}>자유 배치</SubtleButton>
          </div>
        </div>
        <BookPageNavigator reading={editReading} total={spreads.length * 2} edit />
        {isCont && <p className="r-small" style={{ textAlign: 'center' }}>앞 쪽에서 이어진 본문이에요. 본문 내용은 앞 쪽에서 바꿀 수 있어요.</p>}

        {allQrs.some(qrStale) && (
          <div className="r-notice" role="alert">
            <Icon name="warn" size={18} />
            <span>
              QR을 만든 뒤 레시피가 수정된 QR이 있어요: {allQrs.filter(qrStale).map((q) => `‘${qrTitleOf(q)}’`).join(', ')}{' '}
              <button type="button" className="r-link" onClick={openQrTab}>확인하기</button>
            </span>
          </div>
        )}
        {moved && <div className="r-notice r-notice--soft" role="status"><Icon name="check" size={18} /> {moved}</div>}
        {unplaced.length > 0 && (
          <div className="r-notice">
            <Icon name="warn" size={18} />
            <span>
              책에 아직 넣지 않은 QR이 {unplaced.length}개 있어요.{' '}
              <button type="button" className="r-link" onClick={openQrTab}>배치하기</button>
            </span>
          </div>
        )}

        {!isCont && <section className="album-stage__section">
          <h2>페이지 레이아웃</h2>
          <div className="album-editor__layouts">
            {ALBUM_LAYOUTS.map(({ id, capacity, label: name }) => {
              const selected = capacity === getBookPhotoCapacity(cur);
              return <button key={id} type="button" className={selected ? 'is-selected' : ''} aria-pressed={selected}
                onClick={() => { if (!selected) changeLayout(['photo', 'grid', 'steps'].includes(cur.template) ? cur.template : 'photo', capacity); }}>
                <span className={`album-editor__layout-icon is-${id}`} aria-hidden="true">{Array.from({ length: capacity }, (_, i) => <i key={i} />)}</span>
                <strong>{name}</strong>
              </button>;
            })}
          </div>
          <p className="album-stage__muted">칸이 줄면 남는 사진은 아래 사진 트레이로 옮겨져요.</p>
          <details className="album-editor__photo-details">
            <summary>레시피 레이아웃 더 보기</summary>
          <div className="r-book-layout-grid">
            {TEMPLATES.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={cur.template === t.id}
                onClick={() => { if (cur.template !== t.id) changeLayout(t.id); }}
                style={{ textAlign: 'left', padding: 8, borderRadius: 12, background: 'var(--surface)', border: cur.template === t.id ? '2px solid var(--r-dark)' : '1px solid var(--r-line)' }}
              >
                <SpreadView spread={{ ...cur, template: t.id, photoLayout: undefined, boxFrames: undefined, textBoxes: undefined, text: { ...cur.text, mode: TEMPLATE_TEXT[t.id] } }} data={d} book={book} thumb />
                <b style={{ display: 'block', fontSize: 13, marginTop: 6 }}>{t.name}</b>
                <span className="r-small">{t.desc}</span>
              </button>
            ))}
          </div>
          </details>
        </section>}

        {!isCont && <>
          {freePlacement && photoFrame.w === 100 && photoFrame.h === 100 && <p className="album-editor__gesture-hint">쪽을 꽉 채운 사진은 모서리 손잡이로 줄인 뒤 옮길 수 있어요.</p>}
          <BookPhotoEditor key={cur.id} spread={cur} data={d} dataOf={dataOf} book={book} spreads={spreads} photoFrame={photoFrame}
            photoIndex={selectedPhoto} onSelect={(index) => { setPhotoIndex(index); chooseTab('사진'); }}
            onSaveSlots={(photoSlots) => update({ photoSlots })} onSwap={swapPhotos} addPhoto={addExtraPhoto} pageLabel={pageLabel}
            canDrop={!freePlacement} onDropTarget={setTrayDropTarget} onResetFrame={cur.boxFrames?.[`photo:${selectedPhoto}`] ? () => resetFrame(`photo:${selectedPhoto}`) : undefined} />
        </>}

        <div className="album-stage__actions" role="group" aria-label="레시피북 추가 편집">
          {visibleTabs.map(([t, name]) => <SubtleButton key={t} aria-pressed={activeTab === t} onClick={() => chooseTab(t)}>{name}</SubtleButton>)}
        </div>

        {activeTab === '글' && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="r-chips">
              {(reading.side ? [reading.side] : ['left', 'right']).map((side) => <Btn key={side} kind="line" small onClick={() => addText(side)}>
                {reading.side ? '＋ 글상자 추가' : side === 'left' ? '＋ 왼쪽 글상자' : '＋ 오른쪽 글상자'}
              </Btn>)}
            </div>
            {(clip !== null || Object.keys(hiddenText).length > 0) && <div className="r-chips">
              {clip !== null && <Btn kind="line" small onClick={() => addText(selSide, clip)}>붙여넣기</Btn>}
              {Object.keys(hiddenText).length > 0 && <Btn kind="ghost" small onClick={() => update({ hiddenText: {} })}>지운 글상자 되돌리기</Btn>}
            </div>}
            {selectedText && <div className="r-card r-book-edit-panel">
              <div className="r-chips" role="group" aria-label="글상자 편집">
                <Btn kind="line" small onClick={cutSel}>잘라내기</Btn>
                <Btn kind="line" small onClick={copySel}>복사</Btn>
                <Btn kind="line" small disabled={clip === null} onClick={() => addText(selSide, clip)}>붙여넣기</Btn>
                <Btn kind="ghost" small onClick={eraseSel}>지우기</Btn>
              </div>
              {selectedExtra && <label className="r-book-field">글상자 내용
                <textarea className="r-field" rows={3} maxLength={200} value={selectedExtra.text} onChange={(event) => update({
                  textBoxes: textBoxes.map((box) => box.id === selectedText ? { ...box, text: event.target.value } : box),
                })} />
              </label>}
              <label className="r-book-range">
                <span>글자 크기 {Math.round((cur.boxFrames?.[selectedText]?.fontScale ?? 1) * 100)}%</span>
                <input type="range" min={TEXT_SCALE.min} max={TEXT_SCALE.max} step="0.05" value={cur.boxFrames?.[selectedText]?.fontScale ?? 1} onChange={(event) => changeFrame(selectedText, { fontScale: Number(event.target.value) })} />
              </label>
              <div className="r-chips" role="group" aria-label="글자 정렬">
                {[['left', '왼쪽'], ['center', '가운데'], ['right', '오른쪽']].map(([align, name]) => <Btn key={align} kind="line" small aria-pressed={(cur.boxFrames?.[selectedText]?.align ?? 'left') === align} onClick={() => changeFrame(selectedText, { align })}>{name}</Btn>)}
              </div>
              <div className="r-chips">
                {cur.boxFrames?.[selectedText] && <Btn kind="ghost" small onClick={() => resetFrame(selectedText)}>글상자 배치 초기화</Btn>}
                {selectedExtra && <Btn kind="ghost" small onClick={() => removeText(selectedText)}>글상자 삭제</Btn>}
              </div>
            </div>}
            {!isCont && !selectedExtra && (cur.template === 'steps' ? (
              <p className="r-small">이 배치는 재료와 만드는 법을 그대로 보여줘요. 다른 글을 넣으려면 레이아웃을 바꿔 주세요.</p>
            ) : (
              <button type="button" className={`r-opt ${cur.text.mode === 'custom' ? 'is-on' : ''}`}
                onClick={() => update({ text: { ...cur.text, mode: cur.text.mode === 'custom' ? 'recipe' : 'custom' } })}>
                <span className="r-grow"><span className="r-opt__t">직접 쓰기</span><span className="r-small">{cur.text.mode === 'custom' ? '다시 누르면 레시피 내용으로 돌아가요' : '원하는 글을 써 넣어요'}</span></span>
                {cur.text.mode === 'custom' && <Icon name="check" />}
              </button>
            ))}
            {!isCont && !selectedExtra && cur.template !== 'steps' && cur.text.mode === 'story' && d?.stories.length > 1 && (
              <div className="r-chips">
                {d.stories.map((st) => (
                  <button key={st.id} type="button" className={`r-chip ${(cur.text.storyId || d.stories[0].id) === st.id ? 'is-on' : ''}`} onClick={() => update({ text: { ...cur.text, storyId: st.id } })}>{st.title || '이야기'}</button>
                ))}
              </div>
            )}
            {!isCont && !selectedExtra && cur.template !== 'steps' && cur.text.mode === 'custom' && (
              <textarea className="r-field" rows={5} maxLength={600} placeholder="이 쪽에 넣을 글을 써 주세요 (길면 다음 쪽으로 이어져요)" value={cur.text.custom} onChange={(e) => update({ text: { ...cur.text, custom: e.target.value } })} />
            )}
          </section>
        )}

        {activeTab === 'QR' && (() => {
          // 이 쪽 레시피의 QR 을 먼저, 다른 레시피의 QR 은 따로 모아서 보여 준다
          const mine = allQrs.filter((q) => (q.recipe ?? 'cur') === (cur.recipe ?? 'cur'));
          const others = allQrs.filter((q) => (q.recipe ?? 'cur') !== (cur.recipe ?? 'cur'));
          const row = (q, foreign) => {
            const where = qrPlaces[q.id];
            const here = where === label;
            const put = () => {
              if (foreign && !window.confirm(`‘${qrTitleOf(q)}’은(는) ‘${recipeNameOf(q.recipe)}’ 레시피의 QR이에요. ‘${d?.title ?? ''}’ 쪽에 그래도 넣을까요?`)) return;
              placeQr(q.id, label);
            };
            return (
              <div key={q.id} className="r-hlrow" style={here ? { boxShadow: 'inset 0 0 0 1.5px var(--r-dark)' } : undefined}>
                <Icon name="qr" />
                <span className="r-grow">
                  <b>{qrTitleOf(q)}</b>
                  <br />
                  <span className="r-small">{foreign ? `${recipeNameOf(q.recipe)} 레시피 · ` : ''}{here ? '이 쪽에 배치됨' : where ? `${where}에 배치됨` : '아직 배치하지 않았어요'}</span>
                  {qrStale(q) && (
                    <span className="r-small" style={{ display: 'block', color: 'var(--r-warn-ink)' }}>
                      QR을 만든 뒤 레시피가 수정됐어요 · 내용이 맞는지 확인해 주세요 <button type="button" className="r-link" style={{ fontSize: 12 }} onClick={() => ackQr(q.id)}>확인했어요</button>
                    </span>
                  )}
                </span>
                {here
                  ? <button type="button" className="r-link" style={{ fontSize: 12 }} onClick={() => placeQr(q.id, null)}>빼기</button>
                  : <button type="button" className="r-link" style={{ fontSize: 12 }} onClick={put}>{where ? '이 쪽으로 옮기기' : '이 쪽에 넣기'}</button>}
              </div>
            );
          };
          return (
            <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <p className="r-h3">‘{d?.title}’ 레시피의 QR</p>
              {mine.map((q) => row(q, false))}
              {mine.length === 0 && <p className="r-small">이 레시피에 만든 QR이 아직 없어요.</p>}
              {others.length > 0 && (
                <details style={{ marginTop: 4 }}>
                  <summary style={{ cursor: 'pointer', fontWeight: 700 }}>다른 레시피의 QR {others.length}개</summary>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>{others.map((q) => row(q, true))}</div>
                </details>
              )}
              <Btn kind="line" small onClick={() => { setBookReturn({ idx: at, label }); navigate('/recipe/qr/new', { state: { recipe: cur.recipe ?? 'cur' } }); }}>+ ‘{d?.title}’의 새 QR 만들어 {label}에 넣기</Btn>
              <p className="r-small">영상 구간이나 목소리를 골라 QR을 만들면, 저장하는 즉시 이 쪽에 놓이고 여기로 돌아와요</p>
            </section>
          );
        })()}

        {activeTab === '쪽' && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {isCont ? (
              <p className="r-small">이어지는 쪽은 앞 쪽과 함께 움직여요. 앞 쪽(‘{nameOf(cur)}’의 첫 쪽)에서 옮기거나 빼 주세요.</p>
            ) : (
              <>
                <div className="r-row" style={{ gap: 8 }}>
                  <Btn kind="line" small disabled={gi <= 1} onClick={() => move(-1)}>← 앞으로 옮기기</Btn>
                  <Btn kind="line" small disabled={gi >= groups.length - 1} onClick={() => move(1)}>뒤로 옮기기 →</Btn>
                </div>
                <Btn kind="line" small onClick={addSpread}>+ 이 레시피에 쪽 추가</Btn>
                <Btn kind="ghost" small disabled={groups.length <= 2} onClick={removeSpread}>이 쪽 빼기</Btn>
              </>
            )}
            <div>
              <p className="r-small" style={{ marginBottom: 6 }}>책 순서 (지금 보는 쪽이 진하게 보여요)</p>
              <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                {spreads.map((s, i) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => go(i)}
                      aria-current={i === at ? 'true' : undefined}
                      style={{ width: '100%', textAlign: 'left', display: 'flex', gap: 8, padding: '7px 10px', borderRadius: 10, background: i === at ? 'var(--r-dark)' : 'var(--r-cream)', color: i === at ? '#fff' : 'var(--r-dark)', fontSize: 13 }}
                    >
                      <b style={{ flex: 'none', minWidth: 52 }}>{pageLabel(spreads, i)}</b>
                      <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nameOf(s)}{kindLabel(s) ? ` · ${kindLabel(s)}` : ''}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
            <p className="r-small">표지는 맨 앞에 고정돼요 · 쪽을 옮기거나 빼면 QR 위치도 같이 바뀌어요</p>
          </section>
        )}
    </BookPageFrame>

      <BottomSheet open={leaveAsk} onClose={() => setLeaveAsk(false)} title="배치하지 않은 QR이 있어요">
        <div className="r-sheet">
          <p className="r-lead">아래 QR은 책의 어느 쪽에도 놓지 않았어요. 이대로 완료하면 인쇄본에서 빠져요.</p>
          <ul className="r-list">
            {unplaced.map((q) => <li key={q.id}><span><b>{qrTitleOf(q)}</b></span></li>)}
          </ul>
          <div className="r-foot__row">
            <Btn kind="ghost" onClick={goPreview}>빼고 완료</Btn>
            <Btn onClick={() => { setLeaveAsk(false); openQrTab(); }}>QR 배치하기</Btn>
          </div>
        </div>
      </BottomSheet>
    </>
  );
}
