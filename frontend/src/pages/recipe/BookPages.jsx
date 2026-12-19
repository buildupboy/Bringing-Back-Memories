// R-16 책 만들기: ① 사양 선택 · ② 자동 배치 미리보기(쪽 넘기기) · ③ 페이지 편집(템플릿·사진·글·QR·쪽 순서)
// 원칙: 사양은 사용자가 고르고 배치는 RE가 자동으로 한 뒤, 템플릿 안에서만 고친다. 자유 배치 없음.
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import BottomSheet from '../../components/common/BottomSheet.jsx';
import { autoSpreads, blankSpread, COVER_INFO, kindLabel, PAPER_INFO, pageLabel, reflow, resolveSpreads, SpreadView, TEMPLATE_TEXT, uniqueStories, useBookData, useRecipeName, useRegisteredRecipes } from './BookSpread.jsx';
import { BookRender, PaperRender } from './BookMaterials.jsx';
import { useRecipe } from './RecipeContext.jsx';
import { BOOK_COVERS, BOOK_DESIGNS, BOOK_PAPERS, BOOK_SIZES, QRS, TEMPLATES } from './mock.js';
import { Badge, Body, Btn, Foot, Icon, RHeader, Screen } from './ui.jsx';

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
      <Foot><Btn onClick={() => navigate(to, { replace: true })}>{to === '/recipe/list' ? '레시피 고르러 가기' : '책 사양 고르기'}</Btn></Foot>
    </Screen>
  );
}

// 지금 책에 어느 쪽에 어떤 QR 이 있는지
function useQrAt() {
  const { extraQrs, qrPlaces, qrTitleOf, paid, qrStale, ackQr } = useRecipe();
  const allQrs = [...QRS, ...extraQrs];
  // 결제 전에는 QR 칩에 "잠김"을 붙여 아직 작동하지 않는다는 걸 보여 준다
  return { allQrs, qrPlaces, qrTitleOf, paid, qrStale, ackQr, titlesAt: (label) => allQrs.filter((q) => qrPlaces[q.id] === label).map((q) => (paid ? qrTitleOf(q) : `${qrTitleOf(q)} · 결제 후 열림`)) };
}

// 재질 고르기: 실제로 그려 본 모습(질감·광택)과 한 줄 설명을 카드로 보여 준다
function MaterialPicker({ label, options, value, onChange, swatch, info }) {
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
            <b style={{ fontSize: 13 }}>{o}</b>
            <span className="r-small" style={{ fontSize: 11, lineHeight: 1.35 }}>{info[o].desc}</span>
          </button>
        ))}
      </div>
      {info[value]?.note && <p className="r-small" style={{ marginTop: 6 }}>{value} · {info[value].note}</p>}
    </section>
  );
}

/* ---------- ① ---------- */
export function BookSpecPage() {
  const navigate = useNavigate();
  const { book, setBook, bookPick, setQrPlace } = useRecipe();
  const dataOf = useBookData();
  const { allQrs } = useQrAt();
  // 책에는 목록(분류) 순서대로 들어간다
  const keys = useRegisteredRecipes().flatMap((g) => g.items.map((r) => r.key)).filter((k) => bookPick.includes(k));
  const draft = { ...book, title: book.title };
  const set = (patch) => setBook((b) => ({ ...b, ...patch }));
  // 예상 쪽수: 표지 + 레시피마다 (기본 한 펼침면 + 이야기·메모가 있으면 한 펼침면씩)
  const opts = book.opts ?? { stories: true, memo: true };
  const est = autoSpreads(keys, dataOf, book.size, opts);
  const cur = keys.includes('cur') ? dataOf('cur') : null;
  const storyCount = cur ? uniqueStories(cur.stories).length : 0;
  const hasMemo = Boolean(cur?.memo);
  const pages = est.length * 2;

  // 속지 재질을 실제 쪽에 입혀 보여 주려고, 자동 배치한 첫 레시피 쪽을 하나 뽑아 둔다
  const resolved = resolveSpreads(est, dataOf, book.size);
  const firstSpread = resolved.find((x) => x.template !== 'cover' && x.template !== 'cont');
  const firstData = firstSpread?.recipe ? dataOf(firstSpread.recipe) : null;

  if (!keys.length) return <NeedBook title="책 만들기" right="1 / 3" to="/recipe/list" label="책에 넣을 레시피를 먼저 골라 주세요." />;

  const build = () => {
    const spreads = autoSpreads(keys, dataOf, book.size, opts);
    setBook((b) => ({ ...b, title: b.title.trim() || '우리 가족 레시피북', spreads }));
    // QR 은 처음에 지금 만들던 레시피의 첫 쪽에 넣어 둔다. 다른 쪽으로 옮기는 건 페이지 편집에서.
    const first = spreads.findIndex((s) => s.recipe === 'cur');
    allQrs.forEach((q) => setQrPlace(q.id, first > 0 ? pageLabel(spreads, first) : null));
    navigate('/recipe/book/preview', { state: { idx: Math.min(1, spreads.length - 1) } });
  };

  return (
    <Screen>
      <RHeader title="책 만들기" right="1 / 3" />
      <Body>
        <h2 className="r-h1">어떤 책으로 만들까요?</h2>
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <BookRender book={draft} width={book.size === '정사각형' ? 170 : 130} />
        </div>
        <div style={{ textAlign: 'center' }}>
          <b>{book.size} · {book.cover}</b>
          <p className="r-small">{book.paper} 속지 · 레시피 {keys.length}개 · 약 {pages}쪽 · [예상 가격]</p>
        </div>
        <section>
          <label className="r-h3" htmlFor="book-title">책 제목</label>
          <input id="book-title" className="r-field" style={{ marginTop: 6 }} maxLength={24} placeholder="예) 할머니의 손맛" value={book.title} onChange={(e) => set({ title: e.target.value })} />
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
          swatch={(o) => <BookRender book={{ ...draft, cover: o }} width={66} angle={32} />}
        />
        <Chooser label="표지 디자인" options={BOOK_DESIGNS} value={book.design} onChange={(v) => set({ design: v })} />
        <MaterialPicker label="속지" options={BOOK_PAPERS} value={book.paper} onChange={(v) => set({ paper: v })} info={PAPER_INFO} swatch={(o) => <PaperRender paper={o} />} />
        {firstSpread && (
          <section>
            <p className="r-h3" style={{ marginBottom: 8 }}>{book.paper} 속지는 이렇게 보여요</p>
            <SpreadView spread={firstSpread} data={firstData} book={book} />
          </section>
        )}
        <p className="r-small">제목·사진은 다음에 수정할 수 있어요.</p>
      </Body>
      <Foot note="판형·종이는 인쇄 업체 사양에 맞춰 확정돼요">
        <Btn onClick={build}>이 사양으로 자동 배치하기</Btn>
      </Foot>
    </Screen>
  );
}

/* ---------- ② ---------- */
export function BookPreviewPage() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const { book, setBook, bookPick } = useRecipe();
  const dataOf = useBookData();
  const { titlesAt, paid, allQrs, qrStale, qrTitleOf } = useQrAt();
  const raw = book.spreads ?? [];
  const spreads = resolveSpreads(raw, dataOf, book.size); // 글이 넘치면 이어지는 쪽까지 계산된 값
  const [idx, setIdx] = useState(() => Math.min(Math.max(state?.idx ?? 1, 0), Math.max(raw.length - 1, 0)));
  const stripRef = useRef(null);
  const down = useRef(null);

  // 레시피 내용이 바뀌었을 수 있으니 들어올 때 한 번 이어지는 쪽 수를 다시 맞춘다
  useEffect(() => {
    if (!raw.length) return;
    const next = reflow(raw, dataOf, book.size);
    if (next.map((x) => x.id).join() !== raw.map((x) => x.id).join()) setBook((b) => ({ ...b, spreads: next }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // 아래 쪽 목록에서 지금 보는 쪽이 항상 보이게 옮겨 둔다
  useEffect(() => {
    stripRef.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [idx]);

  if (!spreads.length) return <NeedBook title="미리보기" right="2 / 3" to="/recipe/book/spec" label="먼저 책 사양을 골라 자동 배치를 해 주세요." />;

  const go = (d) => setIdx((i) => Math.min(spreads.length - 1, Math.max(0, i + d)));
  const cur = spreads[idx];
  const label = pageLabel(spreads, idx);
  const total = spreads.length * 2;
  const recipeName = cur.recipe ? `${dataOf(cur.recipe).title}${kindLabel(cur) ? ` · ${kindLabel(cur)}` : ''}` : '';

  return (
    <Screen>
      <RHeader title="미리보기" right="2 / 3" />
      <Body>
        <div className="r-notice r-notice--soft"><Icon name="info" size={18} /> RE가 레시피 {bookPick.length}개를 {total}쪽으로 자동 배치했어요</div>
        {!paid && allQrs.length > 0 && <div className="r-notice r-notice--soft"><Icon name="info" size={18} /> 책 속 QR은 결제한 뒤에 작동해요. 결제 전에는 찍어도 열리지 않아요.</div>}
        {allQrs.some(qrStale) && (
          <div className="r-notice" role="alert">
            <Icon name="warn" size={18} />
            <span>QR을 만든 뒤 레시피가 수정된 QR이 있어요: {allQrs.filter(qrStale).map((q) => `‘${qrTitleOf(q)}’`).join(', ')}. 주문하기 전에 확인해 주세요.</span>
          </div>
        )}

        {/* 펼침면: 좌우 버튼, 옆으로 밀기, 키보드 방향키로 넘긴다 */}
        <div
          style={{ position: 'relative', touchAction: 'pan-y', outline: 'none' }}
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1); }}
          onPointerDown={(e) => { down.current = e.clientX; }}
          onPointerUp={(e) => {
            if (down.current == null) return;
            const dx = e.clientX - down.current;
            down.current = null;
            if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
          }}
        >
          <SpreadView spread={cur} data={cur.recipe ? dataOf(cur.recipe) : null} book={book} qrTitles={titlesAt(label)} watermark />
          {['이전', '다음'].map((t, k) => {
            const disabled = k === 0 ? idx === 0 : idx === spreads.length - 1;
            return (
              <button
                key={t}
                type="button"
                aria-label={`${t} 쪽`}
                disabled={disabled}
                onClick={() => go(k === 0 ? -1 : 1)}
                style={{ position: 'absolute', top: '50%', [k === 0 ? 'left' : 'right']: -6, transform: 'translateY(-50%)', width: 34, height: 34, borderRadius: 17, background: 'var(--r-dark)', color: '#fff', fontSize: 20, opacity: disabled ? 0.25 : 0.9, boxShadow: '0 2px 8px rgb(0 0 0 / .25)' }}
              >{k === 0 ? '‹' : '›'}</button>
            );
          })}
        </div>
        <p className="r-small" style={{ textAlign: 'center' }}>{label} / {total}쪽{recipeName ? ` · ${recipeName}` : ''}</p>

        <div ref={stripRef} style={{ display: 'flex', gap: 8, overflowX: 'auto', padding: '4px 2px 8px' }} role="list" aria-label="쪽 목록">
          {spreads.map((s, i) => (
            <button
              key={s.id}
              type="button"
              role="listitem"
              aria-current={i === idx ? 'true' : undefined}
              onClick={() => setIdx(i)}
              style={{ flex: 'none', width: s.template === 'cover' ? 44 : 86, textAlign: 'center', fontSize: 10.5, color: i === idx ? 'var(--r-dark)' : 'var(--r-mute)', fontWeight: i === idx ? 800 : 400 }}
            >
              <div style={{ borderRadius: 4, boxShadow: i === idx ? '0 0 0 2px var(--r-dark)' : undefined }}>
                <SpreadView spread={s} data={s.recipe ? dataOf(s.recipe) : null} book={book} thumb watermark />
              </div>
              <span style={{ display: 'block', marginTop: 3 }}>{pageLabel(spreads, i)}{kindLabel(s) ? <><br />{kindLabel(s)}</> : null}</span>
            </button>
          ))}
        </div>
        <p className="r-small">미리보기에는 모든 쪽에 워터마크가 들어가요. 결제 후 최종 확인을 마치면 워터마크 없이 인쇄돼요.</p>
      </Body>
      <Foot>
        <div className="r-foot__row">
          <Btn kind="ghost" onClick={() => navigate('/recipe/book/edit', { state: { idx } })}>이 쪽 편집</Btn>
          <Btn onClick={() => navigate('/recipe/order/delivery')}>이대로 주문하기</Btn>
        </div>
      </Foot>
    </Screen>
  );
}

/* ---------- ③ ---------- */
const TABS = [
  ['레이아웃', '이 쪽의 배치를 바꿔요'],
  ['사진', '이 쪽에 들어갈 사진을 골라요'],
  ['글', '이 쪽에 들어갈 글을 골라요'],
  ['QR', '이 쪽에 넣을 QR을 골라요'],
  ['쪽', '쪽의 순서를 바꾸거나 추가·삭제해요'],
];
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
  const { state } = useLocation();
  const { book, setBook, setQrPlace, addExtraPhoto, setBookReturn } = useRecipe();
  const dataOf = useBookData();
  const recipeNameOf = useRecipeName();
  const { allQrs, qrPlaces, qrTitleOf, titlesAt, qrStale, ackQr } = useQrAt();
  const raw = book.spreads ?? [];
  useEffect(() => { setBookReturn(null); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const spreads = resolveSpreads(raw, dataOf, book.size);
  const [idx, setIdx] = useState(() => Math.min(Math.max(state?.idx ?? 1, 0), Math.max(raw.length - 1, 0)));
  const [tab, setTab] = useState(state?.tab ?? '레이아웃'); // QR 을 만들고 돌아오면 QR 탭으로
  const [leaveAsk, setLeaveAsk] = useState(false);
  const [moved, setMoved] = useState(''); // 방금 한 작업 결과 ("계란말이를 4–5쪽으로 옮겼어요", "QR을 만들어 이 쪽에 넣었어요")
  const albumRef = useRef(null);

  // 들어올 때 한 번, 이어지는 쪽 수를 다시 맞춘다
  useEffect(() => {
    if (!raw.length) return;
    const next = reflow(raw, dataOf, book.size);
    if (next.map((x) => x.id).join() !== raw.map((x) => x.id).join()) setBook((b) => ({ ...b, spreads: next }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!state?.placed) return;
    const q = allQrs.find((x) => x.id === state.placed);
    if (q) setMoved(`‘${qrTitleOf(q)}’ QR을 만들어 ${pageLabel(raw, Math.min(idx, raw.length - 1))}에 넣었어요`);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!raw.length) return <NeedBook title="페이지 편집" to="/recipe/book/spec" label="먼저 책 사양을 골라 자동 배치를 해 주세요." />;

  const at = Math.min(idx, spreads.length - 1);
  const cur = spreads[at];
  const isCover = cur.template === 'cover';
  const isCont = cur.template === 'cont';
  const d = cur.recipe ? dataOf(cur.recipe) : null;
  const label = pageLabel(spreads, at);
  const unplaced = allQrs.filter((q) => !qrPlaces[q.id]);
  const nameOf = (s) => (s.recipe ? dataOf(s.recipe).title : '표지');

  // 쪽 순서·개수가 바뀌면 QR 이 가리키는 쪽 이름도 같이 옮긴다
  const commit = (next) => {
    const oldById = Object.fromEntries(raw.map((s, i) => [s.id, pageLabel(raw, i)]));
    const newById = Object.fromEntries(next.map((s, i) => [s.id, pageLabel(next, i)]));
    allQrs.forEach((q) => {
      const place = qrPlaces[q.id];
      if (!place) return;
      const sid = Object.keys(oldById).find((k) => oldById[k] === place);
      setQrPlace(q.id, sid && newById[sid] ? newById[sid] : null);
    });
    setBook((b) => ({ ...b, spreads: next }));
  };
  // 이 쪽의 값을 바꾸고, 글 양이 달라졌을 수 있으니 이어지는 쪽도 다시 맞춘다
  const update = (patch) => {
    const next = reflow(raw.map((s) => (s.id === cur.id ? { ...s, ...patch } : s)), dataOf, book.size);
    commit(next);
    setIdx((i) => Math.min(i, next.length - 1));
  };

  const groups = groupsOf(raw);
  const gi = groups.findIndex((g) => g.includes(at));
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
    setIdx(newIdx);
    setMoved(`‘${nameOf(raw[headIdx])}’ 쪽을 ${pageLabel(flat, newIdx)}으로 옮겼어요 (이어지는 쪽도 함께)`);
  };
  const removeSpread = () => {
    if (!window.confirm(`${nameOf(raw[headIdx])} ${pageLabel(raw, headIdx)}을(를) 책에서 뺄까요?`)) return;
    const ids = new Set(group.map((i) => raw[i].id));
    const next = raw.filter((s) => !ids.has(s.id));
    commit(next);
    setIdx(Math.min(headIdx, next.length - 1));
    setMoved(`‘${nameOf(raw[headIdx])}’ 쪽을 책에서 뺐어요`);
  };
  const addSpread = () => {
    const next = [...raw];
    const add = blankSpread(cur.recipe, 'photo');
    next.splice(group.at(-1) + 1, 0, add);
    const re = reflow(next, dataOf, book.size);
    commit(re);
    const newIdx = re.findIndex((s) => s.id === add.id);
    setIdx(newIdx);
    setMoved(`‘${nameOf(add)}’ 쪽을 ${pageLabel(re, newIdx)}에 추가했어요`);
  };

  const setTemplate = (id) => update({ template: id, text: { ...cur.text, mode: TEMPLATE_TEXT[id] } });
  const finish = () => (unplaced.length ? setLeaveAsk(true) : navigate('/recipe/book/preview', { state: { idx: at } }));
  const onSlot = (slot) => setTab(SLOT_TAB[slot]);
  const slotOf = tab === '사진' ? 'photo' : tab === '글' ? 'text' : tab === 'QR' ? 'qr' : null;
  const go = (i) => { setIdx(i); setMoved(''); };

  const onAlbum = (e) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!files.length) return;
    const f = files[0];
    const id = addExtraPhoto(f, f.name);
    update({ photo: { id, src: URL.createObjectURL(f), label: f.name } });
  };
  const photos = d?.photos ?? [];
  const visibleTabs = isCont ? TABS.filter(([t]) => t === '쪽') : TABS;
  const activeTab = isCont ? '쪽' : tab;

  return (
    <Screen>
      <RHeader title="페이지 편집" left={null} right="완료" onRight={finish} />
      <Body>
        <div className="r-row r-row--between">
          <button type="button" className="r-chip" aria-label="앞 쪽" disabled={at <= 0} onClick={() => go(at - 1)}>‹</button>
          <b>{label}{d ? ` · ${d.title}` : ''}{kindLabel(cur) ? ` · ${kindLabel(cur)}` : ''} <span className="r-small">({at + 1} / {spreads.length})</span></b>
          <button type="button" className="r-chip" aria-label="뒤 쪽" disabled={at >= spreads.length - 1} onClick={() => go(at + 1)}>›</button>
        </div>

        <SpreadView spread={cur} data={d} book={book} edit={!isCover && !isCont} sel={slotOf} onSlot={onSlot} qrTitles={titlesAt(label)} />
        {!isCover && !isCont && <p className="r-small" style={{ textAlign: 'center' }}>점선 칸을 누르면 그 칸을 바꾸는 메뉴가 열려요</p>}
        {isCont && <p className="r-small" style={{ textAlign: 'center' }}>앞 쪽의 글이 길어서 이어진 쪽이에요. 글을 바꾸려면 앞 쪽을 편집해 주세요.</p>}

        {allQrs.some(qrStale) && !isCover && (
          <div className="r-notice" role="alert">
            <Icon name="warn" size={18} />
            <span>
              QR을 만든 뒤 레시피가 수정된 QR이 있어요: {allQrs.filter(qrStale).map((q) => `‘${qrTitleOf(q)}’`).join(', ')}{' '}
              <button type="button" className="r-link" onClick={() => !isCont && setTab('QR')}>확인하기</button>
            </span>
          </div>
        )}
        {moved && <div className="r-notice r-notice--soft" role="status"><Icon name="check" size={18} /> {moved}</div>}
        {unplaced.length > 0 && !isCover && (
          <div className="r-notice">
            <Icon name="warn" size={18} />
            <span>
              책에 아직 넣지 않은 QR이 {unplaced.length}개 있어요.{' '}
              <button type="button" className="r-link" onClick={() => !isCont && setTab('QR')}>배치하기</button>
            </span>
          </div>
        )}

        {isCover ? (
          <div className="r-card">
            <p className="r-lead">표지의 제목·종류·디자인은 책 사양에서 바꿀 수 있어요.</p>
            <Btn kind="line" small onClick={() => navigate('/recipe/book/spec')}>책 사양으로 가기</Btn>
          </div>
        ) : (
          <>
            {/* 무엇을 바꿀지 고르는 탭: 이름 아래에 하는 일을 한 줄로 적어 둔다 */}
            <div role="tablist" aria-label="바꿀 것" style={{ display: 'grid', gridTemplateColumns: `repeat(${visibleTabs.length}, 1fr)`, gap: 4 }}>
              {visibleTabs.map(([t]) => (
                <button key={t} type="button" role="tab" aria-selected={activeTab === t} className={`r-chip ${activeTab === t ? 'is-on' : ''}`} style={{ padding: '8px 0', textAlign: 'center' }} onClick={() => setTab(t)}>{t}</button>
              ))}
            </div>
            <p className="r-small">{TABS.find(([t]) => t === activeTab)?.[1]}</p>

            {activeTab === '레이아웃' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
                {TEMPLATES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={cur.template === t.id}
                    onClick={() => setTemplate(t.id)}
                    style={{ textAlign: 'left', padding: 8, borderRadius: 12, background: 'var(--surface)', border: cur.template === t.id ? '2px solid var(--r-dark)' : '1px solid var(--r-line)' }}
                  >
                    <SpreadView spread={resolveSpreads([{ ...cur, template: t.id, text: { ...cur.text, mode: TEMPLATE_TEXT[t.id] } }], dataOf, book.size)[0]} data={d} book={book} thumb />
                    <b style={{ display: 'block', fontSize: 13, marginTop: 6 }}>{t.name}</b>
                    <span className="r-small">{t.desc}</span>
                  </button>
                ))}
              </div>
            )}

            {activeTab === '사진' && (
              <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <input ref={albumRef} type="file" accept="image/*" hidden onChange={onAlbum} />
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                  <button type="button" onClick={() => update({ photo: null })} style={{ aspectRatio: '1', borderRadius: 10, background: 'var(--r-cream)', fontSize: 11, border: !cur.photo ? '2px solid var(--r-dark)' : '1px solid var(--r-line)' }}>자동<br />(기본)</button>
                  {photos.map((p) => (
                    <button key={p.id} type="button" aria-label={p.label} onClick={() => update({ photo: p })} style={{ aspectRatio: '1', borderRadius: 10, overflow: 'hidden', padding: 0, border: cur.photo?.id === p.id ? '2px solid var(--r-dark)' : '1px solid var(--r-line)' }}>
                      <img src={p.src} alt={p.label} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                    </button>
                  ))}
                </div>
                {photos.length === 0 && <p className="r-small">이 레시피에 올린 사진이 아직 없어요. 앨범에서 바로 추가할 수 있어요.</p>}
                <Btn kind="line" small onClick={() => albumRef.current?.click()}>+ 앨범에서 사진 추가</Btn>
              </section>
            )}

            {activeTab === '글' && (
              <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {cur.template === 'steps' ? (
                  <p className="r-small">이 배치는 재료와 만드는 법을 그대로 보여줘요. 다른 글을 넣으려면 레이아웃을 바꿔 주세요.</p>
                ) : (
                  [
                    ['recipe', '재료와 만드는 법', '레시피를 정리한 내용', cur.template !== 'quote' && cur.template !== 'story'],
                    ['story', '가족 이야기', d?.stories.length ? `${d.stories.length}개 중 골라요` : '이 레시피에 쓴 이야기가 없어요', cur.template !== 'quote' && Boolean(d?.stories.length)],
                    ['quote', '가족이 한 말', d?.quote ? `“${d.quote.slice(0, 22)}…”` : '영상·녹음에서 찾은 말이 없어요', Boolean(d?.quote)],
                    ['custom', '직접 쓰기', '원하는 글을 써 넣어요', true],
                  ].map(([m, name, sub, ok]) => (
                    <button key={m} type="button" disabled={!ok} className={`r-opt ${cur.text.mode === m ? 'is-on' : ''}`} onClick={() => update({ text: { ...cur.text, mode: m } })}>
                      <span className="r-grow"><span className="r-opt__t">{name}</span><span className="r-small">{sub}</span></span>
                      {cur.text.mode === m && <Icon name="check" />}
                    </button>
                  ))
                )}
                {cur.template !== 'steps' && cur.text.mode === 'story' && d?.stories.length > 1 && (
                  <div className="r-chips">
                    {d.stories.map((st) => (
                      <button key={st.id} type="button" className={`r-chip ${(cur.text.storyId || d.stories[0].id) === st.id ? 'is-on' : ''}`} onClick={() => update({ text: { ...cur.text, storyId: st.id } })}>{st.title || '이야기'}</button>
                    ))}
                  </div>
                )}
                {cur.template !== 'steps' && cur.text.mode === 'custom' && (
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
                  setQrPlace(q.id, label);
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
                      ? <button type="button" className="r-link" style={{ fontSize: 12 }} onClick={() => setQrPlace(q.id, null)}>빼기</button>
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
          </>
        )}
      </Body>

      <BottomSheet open={leaveAsk} onClose={() => setLeaveAsk(false)} title="배치하지 않은 QR이 있어요">
        <div className="r-sheet">
          <p className="r-lead">아래 QR은 책의 어느 쪽에도 놓지 않았어요. 이대로 완료하면 인쇄본에서 빠져요.</p>
          <ul className="r-list">
            {unplaced.map((q) => <li key={q.id}><span><b>{qrTitleOf(q)}</b></span></li>)}
          </ul>
          <div className="r-foot__row">
            <Btn kind="ghost" onClick={() => { setLeaveAsk(false); navigate('/recipe/book/preview', { state: { idx: at } }); }}>빼고 완료</Btn>
            <Btn onClick={() => { setLeaveAsk(false); setTab('QR'); }}>QR 배치하기</Btn>
          </div>
        </div>
      </BottomSheet>
      <Foot>
        <Btn onClick={finish}>완료 · 미리보기</Btn>
      </Foot>
    </Screen>
  );
}
