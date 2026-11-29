// 책 한 펼침면(왼쪽·오른쪽 쪽)을 그리는 공용 컴포넌트와 책 자동 배치·글 이어 넣기 로직.
// 미리보기·페이지 편집이 같은 그림을 쓰므로, 편집에서 템플릿·사진·글을 바꾸면 미리보기에도 그대로 나온다.
// 글이 한 쪽에 다 안 들어가면 잘라 버리지 않고 "이어지는 쪽"(template 'cont')을 만들어 다음 쪽에 이어 넣는다.
import { useLayoutEffect, useRef, useState } from 'react';
import { CHAPTERS, photoInfo, RECIPE_INGREDIENTS, RECIPE_STEPS } from './mock.js';
import { useRecipe } from './RecipeContext.jsx';
import { TEX } from './materials.js';
import { Icon } from './ui.jsx';

export const SIZE_RATIO = { 정사각형: 1, A5: 148 / 210, B5: 182 / 257 }; // 쪽 하나의 가로/세로
const PAGE_W = 320; // 디자인 기준 쪽 너비(px). 실제 화면에는 비율로 줄여서 보인다.
const PAD = 22; // 쪽 안쪽 여백

// 템플릿 → 그 템플릿에서 글 칸이 처음 보여 줄 내용
export const TEMPLATE_TEXT = { photo: 'recipe', steps: 'recipe', story: 'story', grid: 'recipe', memo: 'recipe', quote: 'quote' };

const C = { dark: '#3b2f27', mute: '#8b7461', line: '#e8dfd3', cream: '#f3ece3', paper: '#f6ead4', terra: '#a8502e' };
const SERIF = "var(--font-serif, 'Noto Serif KR', serif)";
export const pageHeight = (size) => Math.round(PAGE_W / (SIZE_RATIO[size] ?? 1));

/* ---------- 책에 들어갈 레시피 목록 ---------- */
// 등록된 레시피(샘플 목록 + 지금 만들던 레시피). key: 'cur' | `m${id}`
export function useRegisteredRecipes() {
  const { recipeName, recipeTitle, recipeCategory, sourceLabel, sources } = useRecipe();
  const hasCur = Boolean(recipeName.trim()) || Object.values(sources).some(Boolean);
  const chapters = CHAPTERS.map((c) => ({
    name: c.name,
    items: c.items.filter((r) => r.id !== 1).map((r) => ({ key: `m${r.id}`, mockId: r.id, name: r.name, by: r.by, how: r.how, st: r.st })),
  }));
  if (hasCur) {
    const cat = recipeCategory || '국·찌개';
    let g = chapters.find((c) => c.name === cat);
    if (!g) { g = { name: cat, items: [] }; chapters.push(g); }
    g.items.unshift({ key: 'cur', name: recipeTitle, by: '나', how: sourceLabel || '자료 없음', st: 'check', cur: true });
  }
  return chapters.filter((c) => c.items.length);
}

// 레시피 key('cur' | 'm2' …) → 이름. QR 처럼 "어느 레시피 것인지" 보여 줄 때 쓴다.
export function useRecipeName() {
  const { recipeTitle } = useRecipe();
  return (key) => {
    if (!key || key === 'cur') return recipeTitle;
    const id = Number(String(key).slice(1));
    return CHAPTERS.flatMap((c) => c.items).find((r) => r.id === id)?.name ?? '레시피';
  };
}

/* ---------- 레시피별 내용(책에 찍힐 값) ---------- */
export function useBookData() {
  const { recipeTitle, ingredients, steps, servings, stories, extraPhotos, memoPhotos, videoReading, videoReadingValid } = useRecipe();
  return (key) => {
    if (key === 'cur') {
      const sampleFrames = [...new Set(stories.flatMap((story) => story.photos ?? []))].flatMap((id) => {
        const { src, label } = photoInfo(id);
        return src ? [{ id, src, label: `예시 · ${label}` }] : [];
      });
      const photos = [...extraPhotos.map((p) => ({ id: p.id, src: p.url, label: p.label })), ...memoPhotos.map((p) => ({ id: p.id, src: p.url, label: '손글씨 메모' })), ...sampleFrames];
      return {
        key,
        title: recipeTitle,
        meta: servings || '',
        ingredients: ingredients.filter((x) => x.name).map((x) => ({ name: x.name, amount: x.amount ?? '' })),
        steps: steps.map((s) => s.t),
        stories: stories.filter((s) => s.body?.trim()),
        quote: videoReadingValid && videoReading.tip ? videoReading.tip : '',
        photos,
        memo: memoPhotos[0]?.url ?? '',
      };
    }
    const id = Number(String(key).slice(1));
    const rec = CHAPTERS.flatMap((c) => c.items).find((r) => r.id === id);
    return {
      key,
      title: rec?.name ?? '레시피',
      meta: rec?.by ? `${rec.by}의 레시피` : '',
      ingredients: (RECIPE_INGREDIENTS[id] ?? []).map(([name, amount]) => ({ name, amount })),
      steps: RECIPE_STEPS[id] ?? [],
      stories: [],
      quote: '',
      photos: [],
      memo: '',
    };
  };
}

/* ---------- 글 흐름: 쪽 높이에 맞춰 나누기 ---------- */
// 글자 크기·줄 간격으로 어림한 높이(px). 정확한 인쇄 조판이 아니라 "한 쪽에 대략 이만큼 들어간다"는 기준이다.
const H = { ingRow: 20, ingHdr: 22, stepHdr: 32, contHdr: 26, qr: 34, smallPhoto: 90 };
const titleH = (d) => Math.max(1, Math.ceil(d.title.length / 12)) * 28 + (d.meta ? 18 : 0) + 22;
const stepH = (t) => Math.max(1, Math.ceil((t.length + 3) / 21)) * 19 + 4;

// 쪽 칸(슬롯)별로 쓸 수 있는 높이. 머리 쪽(템플릿 첫 펼침면)과 이어지는 쪽이 다르다.
function slotCaps(template, size) {
  const h = pageHeight(size) - PAD * 2;
  if (template === 'steps') return [h - H.smallPhoto, h - H.qr]; // 왼쪽(제목+재료, 작은 사진), 오른쪽(QR 자리)
  if (template === 'story') return [h - H.qr];
  return [h - H.qr]; // photo · grid · memo: 오른쪽 쪽
}
const contCap = (size) => pageHeight(size) - PAD * 2 - H.contHdr;

// 레시피(재료·순서)를 쪽 높이에 맞게 나눈다. 반환: 쪽별 { title, ingHdr, ing[], stepHdr, steps[{n,t}] }
function flowRecipe(d, caps, capRest) {
  const pages = [];
  let cur = null;
  let used = 0;
  const cap = () => (pages.length - 1 < caps.length ? caps[pages.length - 1] : capRest); // 지금 채우는 쪽의 높이
  const open = () => { cur = { title: pages.length === 0, ingHdr: false, ing: [], stepHdr: false, steps: [] }; used = pages.length === 0 ? titleH(d) : 0; pages.push(cur); };
  const room = (h) => used + h <= cap() || (used === 0 && cur.ing.length + cur.steps.length === 0); // 빈 쪽에는 무조건 하나는 넣는다
  open();
  // 재료: 머리글은 첫 줄과 함께 (머리글만 쪽 끝에 남지 않게)
  d.ingredients.forEach((x, i) => {
    const needHdr = cur.ing.length === 0;
    const h = H.ingRow + (needHdr ? H.ingHdr : 0);
    if (!room(h)) { open(); }
    if (cur.ing.length === 0) { cur.ingHdr = true; used += H.ingHdr; }
    cur.ing.push(x);
    used += H.ingRow;
    void i;
  });
  d.steps.forEach((t, i) => {
    const needHdr = cur.steps.length === 0;
    const h = stepH(t) + (needHdr ? H.stepHdr : 0);
    if (!room(h)) { open(); }
    if (cur.steps.length === 0) { cur.stepHdr = true; used += H.stepHdr; }
    cur.steps.push({ n: i + 1, t });
    used += stepH(t);
  });
  return pages;
}

// 긴 글(이야기·직접 쓴 글)을 쪽 높이에 맞게 나눈다
function flowProse(text, caps, capRest, withTitle, d) {
  const out = [];
  let rest = String(text ?? '').trim();
  if (!rest) return [{ prose: '', title: withTitle }];
  while (rest.length) {
    const cap = out.length < caps.length ? caps[out.length] : capRest;
    const head = out.length === 0 && withTitle ? 34 : 0;
    const lines = Math.max(2, Math.floor((cap - head) / 24)); // 13px 글자, 줄 간격 24px
    const maxChars = lines * 21;
    if (rest.length <= maxChars) { out.push({ prose: rest, title: out.length === 0 && withTitle }); break; }
    let cut = rest.lastIndexOf('\n', maxChars);
    if (cut < maxChars * 0.5) cut = rest.lastIndexOf(' ', maxChars);
    if (cut < maxChars * 0.5) cut = maxChars;
    out.push({ prose: rest.slice(0, cut).trim(), title: out.length === 0 && withTitle });
    rest = rest.slice(cut).trim();
  }
  void d;
  return out;
}

// 한 머리 쪽(표지·이어지는 쪽이 아닌 쪽)의 글을 나눈 결과
function partsOf(spread, d, size) {
  if (!d || spread.template === 'cover' || spread.template === 'cont' || spread.template === 'quote') return [];
  const caps = slotCaps(spread.template, size);
  const rest = contCap(size);
  const t = spread.text;
  if (spread.template === 'story') {
    const body = t.mode === 'recipe' ? '' : textOf(spread, d);
    return t.mode === 'recipe' ? flowRecipe(d, caps, rest) : flowProse(body, caps, rest, false, d);
  }
  if (t.mode === 'recipe') return flowRecipe(d, caps, rest);
  return flowProse(textOf(spread, d), caps, rest, true, d);
}
function textOf(spread, d) {
  const t = spread.text;
  if (t.mode === 'story') return (d.stories.find((s) => s.id === t.storyId) ?? d.stories[0])?.body ?? '';
  if (t.mode === 'quote') return d.quote ? `“${d.quote}”` : '';
  if (t.mode === 'custom') return t.custom;
  return '';
}
const firstSlots = (template) => (template === 'steps' ? 2 : 1);

/* ---------- 펼침면 만들기·다시 나누기 ---------- */
let uid = 0;
const newSpreadId = () => `sp${Date.now().toString(36)}${(uid += 1)}`;
export const blankSpread = (recipeKey, template = 'photo') => ({ id: newSpreadId(), recipe: recipeKey, template, photo: null, text: { mode: TEMPLATE_TEXT[template], storyId: '', custom: '' } });

// 고른 레시피마다 펼침면을 만든다: 완성 사진 쪽, 이야기마다 이야기 쪽, 손글씨 메모가 있으면 메모 쪽. 글이 넘치면 이어지는 쪽을 붙인다.
// opts.stories / opts.memo 로 이야기 쪽·메모 쪽을 넣을지 정한다. 똑같은 내용의 이야기는 한 번만 넣는다.
export function autoSpreads(keys, dataOf, size = '정사각형', opts = {}) {
  const withStories = opts.stories !== false;
  const withMemo = opts.memo !== false;
  const out = [{ id: newSpreadId(), recipe: null, template: 'cover', photo: null, text: { mode: 'recipe', storyId: '', custom: '' } }];
  keys.forEach((k) => {
    const d = dataOf(k);
    out.push(blankSpread(k, 'photo'));
    if (withStories) uniqueStories(d.stories).forEach((s) => out.push({ ...blankSpread(k, 'story'), text: { mode: 'story', storyId: s.id, custom: '' } }));
    if (withMemo && d.memo) out.push(blankSpread(k, 'memo'));
  });
  return reflow(out, dataOf, size);
}

// 머리 쪽마다 글이 몇 쪽이 되는지 다시 세어, 이어지는 쪽을 늘리거나 줄인다 (기존 이어지는 쪽의 id 는 최대한 유지)
export function reflow(spreads, dataOf, size = '정사각형') {
  const heads = spreads.filter((s) => s.template !== 'cont');
  const out = [];
  heads.forEach((s) => {
    out.push(s);
    const d = s.recipe ? dataOf(s.recipe) : null;
    const parts = partsOf(s, d, size);
    const extra = Math.max(0, parts.length - firstSlots(s.template));
    const need = Math.ceil(extra / 2);
    const have = spreads.filter((c) => c.template === 'cont' && c.cont === s.id);
    for (let i = 0; i < need; i += 1) out.push(have[i] ?? { id: newSpreadId(), recipe: s.recipe, template: 'cont', cont: s.id, photo: null, text: { mode: 'recipe', storyId: '', custom: '' } });
  });
  return out;
}

// 그릴 때 쓰는 값 붙이기: 각 펼침면에 어느 칸에 어떤 글 조각이 들어가는지(flow) 계산
export function resolveSpreads(spreads, dataOf, size = '정사각형') {
  const partsByHead = {};
  spreads.forEach((s) => { if (s.template !== 'cont') partsByHead[s.id] = partsOf(s, s.recipe ? dataOf(s.recipe) : null, size); });
  return spreads.map((s) => {
    if (s.template === 'cont') {
      const head = spreads.find((h) => h.id === s.cont);
      const parts = partsByHead[s.cont] ?? [];
      const k = spreads.filter((c) => c.template === 'cont' && c.cont === s.cont).findIndex((c) => c.id === s.id);
      const base = firstSlots(head?.template) + k * 2;
      return { ...s, flow: { L: parts[base] ?? null, R: parts[base + 1] ?? null } };
    }
    const parts = partsByHead[s.id] ?? [];
    return { ...s, flow: s.template === 'steps' ? { L: parts[0] ?? null, R: parts[1] ?? null } : { R: parts[0] ?? null } };
  });
}

// 내용이 같은 이야기는 하나만 (테스트 중 같은 글이 여러 번 저장돼도 책에 반복해서 들어가지 않게)
export const uniqueStories = (list) => {
  const seen = new Set();
  return list.filter((s) => { const k = String(s.body).replace(/\s+/g, ' ').trim(); if (seen.has(k)) return false; seen.add(k); return true; });
};
// 쪽 종류 이름: 레시피 쪽은 따로 말하지 않고, 나머지만 이름을 붙인다
export const kindLabel = (s) => (s.template === 'cont' ? '이어서' : s.template === 'story' ? '이야기' : s.template === 'memo' ? '손글씨 메모' : s.template === 'quote' ? '한마디' : '');

// 쪽 번호 이름: 표지는 '표지', 나머지는 '2–3쪽'
export const pageLabel = (spreads, idx) => (idx <= 0 ? '표지' : `${idx * 2}–${idx * 2 + 1}쪽`);

/* ---------- 그리기 ---------- */
function Slot({ name, sel, edit, onSlot, style, children }) {
  if (!edit) return <div style={style}>{children}</div>;
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`${name === 'photo' ? '사진' : name === 'text' ? '글' : 'QR'} 칸`}
      onClick={() => onSlot?.(name)}
      onKeyDown={(e) => e.key === 'Enter' && onSlot?.(name)}
      style={{ ...style, outline: sel === name ? `2px solid ${C.dark}` : '1.5px dashed rgb(59 47 39 / .35)', outlineOffset: -2, cursor: 'pointer' }}
    >
      {children}
    </div>
  );
}

function Photo({ src, label, contain }) {
  if (src) return <img src={src} alt={label ?? ''} style={{ width: '100%', height: '100%', objectFit: contain ? 'contain' : 'cover', display: 'block', background: contain ? C.paper : undefined }} />;
  return (
    <div style={{ width: '100%', height: '100%', background: `linear-gradient(135deg, ${C.cream}, #e7d9c4)`, display: 'grid', placeItems: 'center', color: C.mute, fontSize: 13, textAlign: 'center', padding: 8, boxSizing: 'border-box' }}>
      <span><Icon name="image" size={26} /><br />{label || '사진'}</span>
    </div>
  );
}

// 나눈 글 한 조각을 그린다
function PartView({ part, d, big }) {
  if (!part) return null;
  if (part.prose !== undefined) {
    return (
      <>
        {part.title && <div style={{ fontFamily: SERIF, fontWeight: 700, fontSize: 20, color: C.dark, marginBottom: 10 }}>{d.title}</div>}
        <div style={{ fontFamily: SERIF, fontSize: 13, lineHeight: '24px', color: C.dark, whiteSpace: 'pre-wrap' }}>
          {part.prose || <span style={{ color: C.mute }}>여기에 들어갈 글이 아직 없어요</span>}
        </div>
      </>
    );
  }
  return (
    <>
      {part.title && (
        <>
          <div style={{ fontFamily: SERIF, fontWeight: 700, fontSize: big ? 22 : 22, lineHeight: '28px', color: C.dark }}>{d.title}</div>
          {d.meta && <div style={{ fontSize: 12, color: C.mute, lineHeight: '18px' }}>{d.meta}</div>}
          <div style={{ height: 1, background: C.line, margin: '10px 0 11px' }} />
        </>
      )}
      {part.ing.length > 0 && (
        <>
          <div style={{ fontSize: 11, fontWeight: 800, color: C.terra, height: H.ingHdr, lineHeight: '16px' }}>{part.title || part.ingHdr ? '재료' : ''}</div>
          {part.ing.map((x, i) => (
            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, lineHeight: `${H.ingRow}px`, color: C.dark }}>
              <span>{x.name}</span><span style={{ color: C.mute }}>{x.amount}</span>
            </div>
          ))}
        </>
      )}
      {part.steps.length > 0 && (
        <>
          <div style={{ fontSize: 11, fontWeight: 800, color: C.terra, height: H.stepHdr, lineHeight: `${H.stepHdr + 10}px` }}>만드는 법</div>
          {part.steps.map((s) => (
            <div key={s.n} style={{ fontSize: 12, lineHeight: '19px', color: C.dark, display: 'flex', gap: 6, marginBottom: 4 }}><b style={{ color: C.terra, flex: 'none', width: 12 }}>{s.n}</b><span>{s.t}</span></div>
          ))}
        </>
      )}
    </>
  );
}

function QrStrip({ titles, edit }) {
  if (!titles.length && !edit) return null;
  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', fontSize: 10.5, color: C.mute }}>
      <Icon name="qr" size={16} />
      {titles.length ? titles.map((t) => <span key={t} style={{ background: C.cream, borderRadius: 8, padding: '2px 7px', color: C.dark }}>{t}</span>) : <span>QR을 넣을 수 있어요</span>}
    </div>
  );
}

const pageBox = (left) => ({ position: 'absolute', left, top: 0, width: PAGE_W, height: '100%', padding: PAD, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 8 });

// 오른쪽 쪽 공통 틀: 위는 글, 아래는 QR
function RightPage({ children, edit, sel, onSlot, qrTitles }) {
  return (
    <div style={pageBox(PAGE_W)}>
      <Slot name="text" edit={edit} sel={sel} onSlot={onSlot} style={{ flex: 1, minHeight: 0, overflow: 'hidden', padding: edit ? 4 : 0 }}>{children}</Slot>
      <Slot name="qr" edit={edit} sel={sel} onSlot={onSlot} style={{ flex: 'none', padding: edit ? 4 : 0, minHeight: edit ? 28 : 0 }}><QrStrip titles={qrTitles} edit={edit} /></Slot>
    </div>
  );
}

function PhotoSlotBox({ spread, d, edit, sel, onSlot, style, contain, srcOverride, label }) {
  const p = spread.photo ?? d?.photos?.[0];
  return (
    <Slot name="photo" edit={edit} sel={sel} onSlot={onSlot} style={{ position: 'absolute', overflow: 'hidden', ...style }}>
      <Photo src={srcOverride ?? p?.src} label={label ?? p?.label ?? (d ? `${d.title} 완성 사진` : '사진')} contain={contain} />
    </Slot>
  );
}

function Pages({ spread, d, edit, sel, onSlot, qrTitles, pageH }) {
  const common = { edit, sel, onSlot, qrTitles };
  const left = { position: 'absolute', left: 0, top: 0, width: PAGE_W, height: pageH };
  const f = spread.flow ?? {};
  switch (spread.template) {
    case 'cont':
      return (
        <>
          {[['L', 0], ['R', PAGE_W]].map(([k, x]) => (
            <div key={k} style={pageBox(x)}>
              <div style={{ fontSize: 10.5, color: C.mute, height: H.contHdr - 8, lineHeight: '16px' }}>{d?.title} · 이어서</div>
              <PartView part={f[k]} d={d} />
            </div>
          ))}
        </>
      );
    case 'steps':
      return (
        <>
          <div style={{ ...pageBox(0), gap: 0 }}>
            <PartView part={f.L} d={d} />
            <PhotoSlotBox spread={spread} d={d} edit={edit} sel={sel} onSlot={onSlot} style={{ position: 'relative', marginTop: 'auto', height: 78, borderRadius: 6, flex: 'none' }} />
          </div>
          <RightPage {...common}><PartView part={f.R} d={d} /></RightPage>
        </>
      );
    case 'story':
      return (
        <>
          <div style={{ ...left }}>
            <PhotoSlotBox spread={spread} d={d} edit={edit} sel={sel} onSlot={onSlot} style={{ left: 0, top: 0, width: '100%', height: '68%' }} />
            <div style={{ position: 'absolute', left: PAD, right: PAD, bottom: PAD, top: '72%', fontFamily: SERIF, fontWeight: 700, fontSize: 22, color: C.dark }}>{d.title}</div>
          </div>
          <RightPage {...common}><PartView part={f.R} d={d} /></RightPage>
        </>
      );
    case 'grid': {
      const cells = [0, 1, 2, 3].map((i) => (i === 0 ? (spread.photo ?? d.photos[0]) : d.photos[i]) ?? null);
      return (
        <>
          <div style={{ ...left, padding: 14, boxSizing: 'border-box' }}>
            <Slot name="photo" edit={edit} sel={sel} onSlot={onSlot} style={{ width: '100%', height: '100%', display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: '1fr 1fr', gap: 8 }}>
              {cells.map((p, i) => <div key={i} style={{ overflow: 'hidden', borderRadius: 6 }}><Photo src={p?.src} label={p?.label ?? `${d.title} 사진 ${i + 1}`} /></div>)}
            </Slot>
          </div>
          <RightPage {...common}><PartView part={f.R} d={d} /></RightPage>
        </>
      );
    }
    case 'memo':
      return (
        <>
          <div style={{ ...left, padding: 18, boxSizing: 'border-box', background: C.paper }}>
            <PhotoSlotBox spread={spread} d={d} edit={edit} sel={sel} onSlot={onSlot} style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 4 }} contain srcOverride={spread.photo?.src ?? d.memo} label={`${d.title} · 손글씨 메모`} />
          </div>
          <RightPage {...common}><PartView part={f.R} d={d} /></RightPage>
        </>
      );
    case 'quote':
      return (
        <>
          <div style={{ ...left, padding: 34, boxSizing: 'border-box', display: 'flex', alignItems: 'center', background: C.cream }}>
            <Slot name="text" edit={edit} sel={sel} onSlot={onSlot} style={{ width: '100%' }}>
              <div style={{ fontFamily: SERIF, fontSize: 24, lineHeight: 1.6, color: C.dark }}>
                {spread.text.mode === 'custom' ? spread.text.custom : (d.quote ? `“${d.quote}”` : <span style={{ color: C.mute, fontSize: 15 }}>가족이 한 말이 아직 없어요. 글 탭에서 직접 쓸 수 있어요</span>)}
              </div>
            </Slot>
          </div>
          <div style={{ ...pageBox(PAGE_W), gap: 10 }}>
            <PhotoSlotBox spread={spread} d={d} edit={edit} sel={sel} onSlot={onSlot} style={{ position: 'relative', flex: 1, minHeight: 0, borderRadius: 6 }} />
            <div style={{ fontFamily: SERIF, fontWeight: 700, fontSize: 20, color: C.dark }}>{d.title}</div>
            <Slot name="qr" edit={edit} sel={sel} onSlot={onSlot} style={{ padding: edit ? 4 : 0 }}><QrStrip titles={qrTitles} edit={edit} /></Slot>
          </div>
        </>
      );
    case 'photo':
    default:
      return (
        <>
          <PhotoSlotBox spread={spread} d={d} edit={edit} sel={sel} onSlot={onSlot} style={{ ...left }} />
          <RightPage {...common}><PartView part={f.R} d={d} big /></RightPage>
        </>
      );
  }
}

// 표지·속지 재질: 화면에서 질감과 광택으로 구분해 보여 준다 (실제 인쇄 색·질감과는 다를 수 있다)
export const COVER_INFO = {
  하드커버: { desc: '단단한 판지 표지 · 오래 두고 봐요', note: '두께 약 3mm · 표지 모서리가 각져요' },
  소프트커버: { desc: '가볍고 휘어지는 표지 · 들고 다니기 좋아요', note: '두께 약 0.4mm · 모서리가 부드러워요' },
  '천 표지': { desc: '천을 입힌 표지 · 부드러운 촉감', note: '제목이 눌러 찍혀 도드라져요' },
};
export const PAPER_INFO = {
  무광: { desc: '차분하고 글씨가 또렷해요', bg: '#fbf8f0', tex: [TEX.fine], texOpacity: 0.55, sheen: null },
  유광: { desc: '사진이 선명하고 반짝여요', bg: '#fefefe', tex: [TEX.fine], texOpacity: 0.12, sheen: 'linear-gradient(112deg, rgba(255,255,255,0) 28%, rgba(255,255,255,.55) 42%, rgba(255,255,255,.12) 50%, rgba(255,255,255,0) 64%)' },
  '미색 종이': { desc: '눈이 편하고 따뜻한 색이에요', bg: '#f1e6c8', tex: [TEX.fiber, TEX.specks], texOpacity: 0.7, sheen: null },
};

// 표지 바탕색
export const coverBase = (book) => (book.cover === '천 표지' ? '#6e5a49' : book.design === '단색 미니멀' ? '#efe6d6' : C.terra);

// 표지 한 쪽: 종류(하드·소프트·천)마다 재질 무늬와 가장자리 처리가 다르다
export function Cover({ book }) {
  const mini = book.design === '단색 미니멀';
  const base = coverBase(book);
  const fg = mini ? C.dark : '#fff';
  const surface = {
    하드커버: {
      backgroundColor: base,
      backgroundImage: `${TEX.grain}, linear-gradient(135deg, rgba(255,255,255,.2) 0%, rgba(255,255,255,0) 40%, rgba(0,0,0,.18) 100%)`,
      backgroundBlendMode: 'multiply, normal',
      boxShadow: 'inset 11px 0 0 rgba(0,0,0,.16), inset 13px 0 3px -2px rgba(255,255,255,.32), inset 15px 0 6px -4px rgba(0,0,0,.35), inset 0 1px 0 rgba(255,255,255,.28), inset 0 -1px 0 rgba(0,0,0,.25), inset -1px 0 0 rgba(0,0,0,.2)',
    },
    소프트커버: {
      backgroundColor: base,
      backgroundImage: `${TEX.fine}, linear-gradient(100deg, rgba(0,0,0,.2) 0%, rgba(0,0,0,.04) 5%, rgba(255,255,255,.1) 14%, rgba(255,255,255,0) 40%, rgba(0,0,0,.08) 100%)`,
      backgroundBlendMode: 'multiply, normal',
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,.3), inset 0 -1px 0 rgba(0,0,0,.2)',
    },
    '천 표지': {
      backgroundColor: base,
      backgroundImage: `${TEX.weave}, linear-gradient(135deg, rgba(255,255,255,.12) 0%, rgba(0,0,0,.2) 100%)`,
      backgroundBlendMode: 'multiply, normal',
      boxShadow: 'inset 11px 0 0 rgba(0,0,0,.2), inset 13px 0 4px -2px rgba(255,255,255,.18), inset 15px 0 6px -4px rgba(0,0,0,.4), inset 0 0 0 1px rgba(0,0,0,.2)',
    },
  }[book.cover] ?? {};
  const title = book.design === '손글씨 제목' ? "'Nanum Pen Script','Gaegu',cursive" : SERIF;
  const cloth = book.cover === '천 표지';
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width: PAGE_W, height: '100%', color: fg, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: 14, padding: 30, textAlign: 'center', boxSizing: 'border-box', ...surface }}>
      {cloth && <div aria-hidden="true" style={{ position: 'absolute', inset: 20, border: `2px solid ${mini ? 'rgb(59 47 39 / .3)' : 'rgb(255 255 255 / .28)'}`, boxShadow: `0 1px 0 ${mini ? 'rgb(255 255 255 / .6)' : 'rgb(255 255 255 / .12)'}, inset 0 1px 0 rgb(0 0 0 / .25)`, borderRadius: 3, pointerEvents: 'none' }} />}
      <div style={{ width: 52, height: 3, background: 'currentColor', opacity: 0.6 }} />
      <div style={{ fontFamily: title, fontSize: book.design === '손글씨 제목' ? 38 : 28, fontWeight: 700, lineHeight: 1.3, textShadow: cloth ? (mini ? '0 1px 0 rgba(255,255,255,.8), 0 -1px 1px rgba(0,0,0,.35)' : '0 -1px 1px rgba(0,0,0,.6), 0 1px 0 rgba(255,255,255,.3)') : '0 1px 1px rgba(0,0,0,.18)' }}>{book.title || '우리 가족 레시피북'}</div>
      <div style={{ fontSize: 12, opacity: 0.8 }}>{book.design}</div>
    </div>
  );
}

// 쪽마다 들어가는 워터마크 (미리보기용). 한 펼침면이면 왼쪽·오른쪽 쪽에 각각 하나씩.
function Watermark({ x, pageH }) {
  return (
    <div aria-hidden="true" style={{ position: 'absolute', left: x, top: 0, width: PAGE_W, height: pageH, display: 'grid', placeItems: 'center', pointerEvents: 'none', overflow: 'hidden' }}>
      <span style={{ transform: 'rotate(-20deg)', fontSize: 34, fontWeight: 800, color: 'rgb(59 47 39 / 0.13)', whiteSpace: 'nowrap', letterSpacing: 1 }}>RE 미리보기</span>
    </div>
  );
}

const isCoverOf = (s) => s.template === 'cover';

// 한 펼침면. thumb 이면 작게, edit 이면 칸마다 눌러서 바꿀 수 있다. spread 는 resolveSpreads 를 거친 값이어야 글이 나온다.
export function SpreadView({ spread, data, book, edit = false, thumb = false, sel, onSlot, qrTitles = [], watermark = false }) {
  const paper = PAPER_INFO[book.paper] ?? PAPER_INFO.무광;
  const ratio = SIZE_RATIO[book.size] ?? 1;
  const pageH = Math.round(PAGE_W / ratio);
  const isCover = spread.template === 'cover';
  const baseW = isCover ? PAGE_W : PAGE_W * 2;
  const ref = useRef(null);
  const [scale, setScale] = useState(thumb ? 0.3 : 0.6);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const fit = () => setScale(el.clientWidth / baseW);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [baseW]);
  return (
    <div ref={ref} style={{ position: 'relative', width: '100%', aspectRatio: `${baseW} / ${pageH}`, overflow: 'hidden', background: isCoverOf(spread) ? 'transparent' : paper.bg, borderRadius: thumb ? 3 : spread.template === 'cover' && book.cover !== '소프트커버' ? 3 : 6, boxShadow: thumb ? '0 0 0 1px #e8dfd3' : '0 6px 18px rgb(0 0 0 / .14), 0 0 0 1px #e8dfd3' }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: baseW, height: pageH, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
        {isCover ? <Cover book={book} /> : <Pages spread={spread} d={data} edit={edit} sel={sel} onSlot={onSlot} qrTitles={qrTitles} pageH={pageH} />}
        {!isCover && <div style={{ position: 'absolute', left: PAGE_W - 1, top: 0, width: 2, height: '100%', background: 'linear-gradient(90deg, rgb(0 0 0 / .08), rgb(0 0 0 / .02))', pointerEvents: 'none' }} />}
        {!isCover && paper.sheen && <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: paper.sheen, pointerEvents: 'none' }} />}
        {watermark && (isCover ? <Watermark x={0} pageH={pageH} /> : <><Watermark x={0} pageH={pageH} /><Watermark x={PAGE_W} pageH={pageH} /></>)}
      </div>
      {/* 속지 질감: 종이결(섬유)을 실제 크기로 한 겹 덮는다. 작은 그림에서는 생략 */}
      {!isCover && !thumb && <div aria-hidden="true" style={{ position: 'absolute', inset: 0, backgroundImage: paper.tex.join(','), mixBlendMode: 'multiply', opacity: paper.texOpacity, pointerEvents: 'none' }} />}
    </div>
  );
}
