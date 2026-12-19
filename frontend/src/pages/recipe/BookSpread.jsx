// 책 한 펼침면(왼쪽·오른쪽 쪽)을 그리는 공용 컴포넌트와 책 자동 배치·글 이어 넣기 로직.
// 미리보기·페이지 편집이 같은 그림을 쓰므로, 편집에서 템플릿·사진·글을 바꾸면 미리보기에도 그대로 나온다.
// 글이 한 쪽에 다 안 들어가면 잘라 버리지 않고 "이어지는 쪽"(template 'cont')을 만들어 다음 쪽에 이어 넣는다.
import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSlotGestures } from '../album/albumGestures.js';
import BookCanvasBox from './BookCanvasBox.jsx';
import QrImage from './RecipeQrImage.jsx';
import { RecipeBookCover } from './RecipeBookCover.jsx';
import { BOOK_PAGE_PAD, BOOK_PAGE_WIDTH, getBookFrames, NEW_TEXT_FRAME } from './bookCanvasLayout.js';
import { CHAPTERS, photoInfo } from './mock.js';
import { useRecipe } from './RecipeContext.jsx';
import { RECIPE_EXAMPLES } from './recipeExamples.js';
import { TEX } from './materials.js';
import { Icon } from './ui.jsx';
import { DEFAULT_BOOK_PHOTO_CROP, getBookPhotoSlots } from './bookPhotoLayout.js';

export const SIZE_RATIO = { 정사각형: 1, A5: 148 / 210, B5: 182 / 257 }; // 쪽 하나의 가로/세로
const PAGE_W = BOOK_PAGE_WIDTH;
const PAD = BOOK_PAGE_PAD;

// 템플릿 → 그 템플릿에서 글 칸이 처음 보여 줄 내용
export const TEMPLATE_TEXT = { photo: 'recipe', steps: 'recipe', story: 'story', grid: 'recipe', memo: 'recipe', quote: 'quote' };

const C = { dark: '#3b2f27', mute: '#8b7461', line: '#e8dfd3', cream: '#f3ece3', paper: '#f6ead4', terra: '#a8502e' };
const SERIF = "var(--font-serif, 'Noto Serif KR', serif)";
export const pageHeight = (size) => Math.round(PAGE_W / (SIZE_RATIO[size] ?? 1));

/* ---------- 책에 들어갈 레시피 목록 ---------- */
// 등록된 레시피(샘플 목록 + 지금 만들던 레시피). key: 'cur' | `m${id}`
export function useRegisteredRecipes() {
  const { recipeName, recipeTitle, recipeCategory, sourceLabel, sources, hiddenRecipes, recipeEdits } = useRecipe();
  const hasCur = Boolean(recipeName.trim()) || Object.values(sources).some(Boolean);
  const chapters = CHAPTERS.map((c) => ({
    name: c.name,
    items: c.items.filter((r) => r.id !== 1 && !hiddenRecipes.includes(`m${r.id}`)).map((r) => ({
      key: `m${r.id}`, name: recipeEdits?.[`m${r.id}`]?.title || r.name, by: r.by, how: recipeEdits?.[`m${r.id}`] ? recipeEdits[`m${r.id}`].meta ?? '' : RECIPE_EXAMPLES[r.id].meta, st: 'done',
    })),
  }));
  if (hasCur) {
    const cat = recipeCategory || '국·찌개';
    let g = chapters.find((c) => c.name === cat);
    if (!g) { g = { name: cat, items: [] }; chapters.push(g); }
    g.items.unshift({ key: 'cur', name: recipeTitle, by: '나', how: sourceLabel || '자료 없음', st: Object.values(sources).some(Boolean) ? 'check' : 'writing', cur: true });
  }
  return chapters.filter((c) => c.items.length);
}

// 레시피 key('cur' | 'm2' …) → 이름. QR 처럼 "어느 레시피 것인지" 보여 줄 때 쓴다.
export function useRecipeName() {
  const { recipeTitle, recipeEdits } = useRecipe();
  return (key) => {
    if (!key || key === 'cur') return recipeTitle;
    const id = Number(String(key).slice(1));
    return recipeEdits?.[key]?.title || CHAPTERS.flatMap((c) => c.items).find((r) => r.id === id)?.name || '레시피';
  };
}

/* ---------- 레시피별 내용(책에 찍힐 값) ---------- */
export function useBookData() {
  const { book, recipeTitle, ingredients, steps, servings, stories, extraPhotos, memoPhotos, videoReading, videoReadingValid, measures, recipeEdits, bookPick } = useRecipe();
  const savedSlots = (book.spreads ?? []).flatMap((spread) => (spread.photoSlots ?? []).map((slot) => slot?.id));
  const sampleIds = new Set([...stories.flatMap((story) => story.photos ?? []), ...savedSlots, book.coverPhotoId].filter(Boolean));
  const sampleFrames = [...sampleIds].flatMap((id) => {
    const { src, label } = photoInfo(id);
    return src ? [{ id, src, label: `예시 · ${label}` }] : [];
  });
  // 표지 사진을 따로 고르지 않았을 때 기본으로 쓸 수 있는 사진은 이 책에 담은 레시피의 것뿐이다.
  // 이 사진들은 모두 내가 만든 레시피('cur')의 것이라, 그 레시피를 책에 고르지 않았다면 기본 표지에 쓰지 않는다.
  const coverOk = (bookPick ?? []).includes('cur');
  const photoLibrary = [
    ...extraPhotos.map((p) => ({ id: p.id, src: p.url, label: p.label })),
    ...memoPhotos.map((p) => ({ id: p.id, src: p.url, label: '손글씨 메모' })),
    ...sampleFrames,
  ].map((p) => ({ ...p, cover: coverOk }));
  const measureById = new Map(measures.map((measure) => [measure.id, measure]));
  const amountOf = (ingredient) => {
    const measure = measureById.get(ingredient.id);
    if (!measure) return ingredient.amount ?? '';
    if (measure.status === 'check' && measure.numeric === false) return measure.original || '';
    return `${measure.status === 'check' ? '약 ' : ''}${measure.amount}${measure.unit}`;
  };
  return (key) => {
    if (key === 'cur') {
      return {
        key,
        title: recipeTitle,
        meta: servings || '',
        ingredients: ingredients.filter((x) => x.name).map((x) => ({ name: x.name, amount: amountOf(x) })),
        steps: steps.map((s) => s.t),
        stories: stories.filter((s) => s.body?.trim()),
        quote: videoReadingValid && videoReading.tip ? videoReading.tip : '',
        photos: photoLibrary,
        photoLibrary,
        trayLibrary: photoLibrary, // 사진 고르는 목록: 내가 올린 사진(함께 모은 사진 포함)은 내 레시피에만 보인다
        memo: memoPhotos[0]?.url ?? '',
      };
    }
    const id = Number(String(key).slice(1));
    const rec = CHAPTERS.flatMap((c) => c.items).find((r) => r.id === id);
    const example = RECIPE_EXAMPLES[id];
    const edit = recipeEdits?.[key]; // 사용자가 고친 내용이 있으면 그것을 쓴다
    return {
      key,
      title: edit?.title || (rec?.name ?? '레시피'),
      meta: edit ? edit.meta ?? '' : example?.meta ?? '',
      ingredients: edit ? edit.ingredients : (example?.ingredients ?? []).map(([name, amount]) => ({ name, amount })),
      steps: edit ? edit.steps : example?.steps ?? [],
      stories: [],
      quote: '',
      photos: [],
      photoLibrary, // 이미 칸에 넣은 사진을 찾을 때 쓴다
      trayLibrary: sampleFrames, // 다른 레시피에는 내가 올린 사진을 보여 주지 않는다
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
function slotCaps(spread, size) {
  const h = pageHeight(size) - PAD * 2;
  const { template, boxFrames } = spread;
  const cap = (side, automatic) => {
    const frame = boxFrames?.[`text:${side}`];
    const height = frame?.h == null ? automatic : pageHeight(size) * frame.h / 100;
    return height / (frame?.fontScale ?? 1);
  };
  if (template === 'steps') return [cap('left', h - H.smallPhoto), cap('right', h - H.qr)];
  return [cap('right', h - H.qr)];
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
  const caps = slotCaps(spread, size);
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
    const have = spreads.filter((c) => c.template === 'cont' && c.cont === s.id);
    const lastEdited = have.findLastIndex((page) => page.textBoxes?.length || Object.keys(page.boxFrames ?? {}).length);
    const need = Math.max(Math.ceil(extra / 2), lastEdited + 1);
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
function QrSlot({ selected, edit, onSlot, children }) {
  if (!edit) return children;
  return (
    <button type="button" aria-label="QR 칸" aria-pressed={selected} onClick={() => onSlot?.('qr')}
      style={{ width: '100%', padding: 4, outline: selected ? `2px solid ${C.dark}` : '1.5px dashed rgb(59 47 39 / .35)', outlineOffset: -2 }}>
      {children}
    </button>
  );
}

function Photo({ src, label, contain, crop }) {
  const { x, y, scale } = crop ?? DEFAULT_BOOK_PHOTO_CROP;
  const fit = crop?.fit ?? (contain ? 'contain' : 'cover');
  if (src) return <img src={src} alt={label ?? ''} draggable={false} style={{ width: '100%', height: '100%', objectFit: fit, objectPosition: `${x}% ${y}%`, transform: `scale(${scale})`, transformOrigin: `${x}% ${y}%`, display: 'block', background: fit === 'contain' ? C.paper : undefined }} />;
  return (
    <div style={{ width: '100%', height: '100%', background: `linear-gradient(135deg, ${C.cream}, #e7d9c4)`, display: 'grid', placeItems: 'center', color: C.mute, fontSize: 13, textAlign: 'center', padding: 8, boxSizing: 'border-box' }}>
      <span><Icon name="image" size={26} /><br />{label || '사진'}</span>
    </div>
  );
}

// 나눈 글 한 조각을 그린다
function PartView({ part, d, big, section = 'all' }) {
  if (!part) return null;
  if (part.prose !== undefined) {
    if (section === 'steps') return null;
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
      {section !== 'steps' && part.title && (
        <>
          <div style={{ fontFamily: SERIF, fontWeight: 700, fontSize: big ? 22 : 22, lineHeight: '28px', color: C.dark }}>{d.title}</div>
          {d.meta && <div style={{ fontSize: 12, color: C.mute, lineHeight: '18px' }}>{d.meta}</div>}
          <div style={{ height: 1, background: C.line, margin: '10px 0 11px' }} />
        </>
      )}
      {section !== 'steps' && part.ing.length > 0 && (
        <>
          <div style={{ fontSize: 11, fontWeight: 800, color: C.terra, height: H.ingHdr, lineHeight: '16px' }}>{part.title || part.ingHdr ? '재료' : ''}</div>
          {part.ing.map((x, i) => (
            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, lineHeight: `${H.ingRow}px`, color: C.dark }}>
              <span>{x.name}</span><span style={{ color: C.mute }}>{x.amount}</span>
            </div>
          ))}
        </>
      )}
      {section !== 'head' && part.steps.length > 0 && (
        <>
          <div style={{ fontSize: 11, fontWeight: 800, color: C.terra, height: section === 'steps' ? 22 : H.stepHdr, lineHeight: section === 'steps' ? '16px' : `${H.stepHdr + 10}px` }}>만드는 법</div>
          {part.steps.map((s) => (
            <div key={s.n} style={{ fontSize: 12, lineHeight: '19px', color: C.dark, display: 'flex', gap: 6, marginBottom: 4 }}><b style={{ color: C.terra, flex: 'none', width: 12 }}>{s.n}</b><span>{s.t}</span></div>
          ))}
        </>
      )}
    </>
  );
}

function QrStrip({ qrs, edit }) {
  if (!qrs.length) return edit ? <span className="r-book-qr-empty"><Icon name="qr" size={16} /> QR을 넣을 수 있어요</span> : null;
  const size = Math.max(12, Math.min(27, Math.floor(225 / qrs.length) - 4));
  return (
    <span className="r-book-qr-list">
      {qrs.map((qr) => (
        <span key={qr.id} className="r-book-qr-card" data-book-qr-id={qr.id} title={qr.title}>
          <QrImage id={qr.id} locked={qr.locked} size={size} compact />
          <span className="r-book-qr-copy">
            <strong>{qr.title}</strong>
            <small>{qr.kind === 'voice' ? '목소리 QR' : '동영상 QR'}{qr.locked ? ' · 잠김' : ''}</small>
          </span>
        </span>
      ))}
    </span>
  );
}

function Pages({ spread, d, edit, sel, onSlot, onBoxChange, onPhotoSwap, photoPicker, trayDropTarget, qrs, pageH }) {
  const { text, photos } = getBookFrames(spread, pageH, qrs.length > 0);
  const slots = getBookPhotoSlots(spread, d);
  const library = d?.photoLibrary ?? d?.photos ?? [];
  const { bind, drag } = useSlotGestures({ enabled: Boolean(onPhotoSwap), onSlotSwap: onPhotoSwap });
  const dragPhoto = drag && library.find((entry) => entry.id === slots[drag.from]?.id);
  const flow = spread.flow ?? {};
  const continuation = spread.template === 'cont';
  const quote = spread.template === 'quote';
  const textOfSide = (side) => {
    if (quote && side === 'left') return (
      <div style={{ fontFamily: SERIF, fontSize: 24, lineHeight: 1.6, color: C.dark }}>
        {spread.text.mode === 'custom' ? spread.text.custom : d?.quote ? `“${d.quote}”` : <span style={{ color: C.mute, fontSize: 15 }}>글 탭에서 가족이 남긴 말을 넣어 보세요.</span>}
      </div>
    );
    if ((spread.template === 'story' && side === 'left') || (quote && side === 'right')) return (
      <div style={{ fontFamily: SERIF, fontWeight: 700, fontSize: 22, color: C.dark }}>{d?.title}</div>
    );
    return <PartView part={side === 'left' ? flow.L : flow.R} d={d} />;
  };
  const partOf = (side) => (side === 'left' ? flow.L : flow.R);
  // 재료와 만드는 법을 따로 옮길 수 있게 두 상자로 나눈다 (표지·한마디·이어지는 쪽 같은 글은 그대로)
  const splitOf = (side) => {
    const part = partOf(side);
    if ((quote) || (spread.template === 'story' && side === 'left') || !part || part.prose !== undefined) return null;
    if (!part.ing.length || !part.steps.length) return null;
    const headPx = (part.title ? titleH(d) : 0) + H.ingHdr + part.ing.length * H.ingRow + 8;
    return { part, headPct: Math.min(headPx / pageH * 100, text[side].h - 12) };
  };
  const renderText = (id, frame, label, content, side) => (
    <BookCanvasBox key={id} id={id} frame={{ ...frame, ...spread.boxFrames?.[id] }} edit={edit} selected={sel === id} canMove={Boolean(onBoxChange)}
      label={label} onSelect={() => onSlot?.('text', id, side)} onChange={onBoxChange}>
      {content}
    </BookCanvasBox>
  );

  return <>
    {['left', 'right'].map((side) => (
    <div key={side} className="r-book-page" style={{
      left: side === 'left' ? 0 : PAGE_W,
      width: PAGE_W,
      background: side === 'left' ? (quote ? C.cream : spread.template === 'memo' ? C.paper : undefined) : undefined,
    }}>
      {photos.map((item, index) => {
        if (item.side !== side) return null;
        const id = `photo:${index}`;
        const slot = slots[index];
        const photo = slot && library.find((entry) => entry.id === slot.id);
        const slotDrag = onPhotoSwap ? { ...bind(index, Boolean(photo) && photos.length > 1), 'data-recipe-swap-source': photo && photos.length > 1 ? 'true' : undefined } : undefined;
        return (
          <BookCanvasBox key={id} id={id} photo canMove={Boolean(photo) && Boolean(onBoxChange) && !onPhotoSwap} slotDrag={slotDrag} dropTarget={drag?.over === index || trayDropTarget === index} frame={{ ...item.frame, ...spread.boxFrames?.[id] }}
            edit={edit || Boolean(photoPicker && photoPicker.blocked !== index)} selected={sel === id}
            label={`${index + 1}번 칸, ${photo?.label ?? '빈 공간'}`}
            onSelect={() => photoPicker ? photoPicker.pick(index) : onSlot?.('photo', index, side)} onChange={onBoxChange}>
            <Photo src={photo?.src} crop={slot?.crop} contain={spread.template === 'memo'} label={photo?.label ?? `${index + 1}번 사진 칸`} />
          </BookCanvasBox>
        );
      })}
      {continuation && <div style={{ position: 'absolute', left: PAD, top: PAD, fontSize: 10.5, color: C.mute }}>{d?.title} · 이어서</div>}
      {text[side] && (() => {
        const sp = splitOf(side);
        const hide = spread.hiddenText ?? {};
        if (!sp) return !hide[`text:${side}`] && renderText(`text:${side}`, text[side], side === 'left' ? '왼쪽 레시피 글상자' : '오른쪽 레시피 글상자', textOfSide(side), side);
        const f = text[side];
        return <>
          {!hide[`text:${side}`] && renderText(`text:${side}`, { ...f, h: sp.headPct }, '재료 글상자', <PartView part={sp.part} d={d} section="head" />, side)}
          {!hide[`text:${side}:steps`] && renderText(`text:${side}:steps`, { ...f, y: f.y + sp.headPct, h: f.h - sp.headPct }, '만드는 법 글상자', <PartView part={sp.part} d={d} section="steps" />, side)}
        </>;
      })()}
      {(spread.textBoxes ?? []).filter((item) => item.side === side && !(spread.hiddenText ?? {})[item.id]).map((item) => renderText(
        item.id, NEW_TEXT_FRAME, '추가 글상자',
        <div className="r-book-box__text" style={{ fontFamily: SERIF, color: C.dark }}>{item.text || (edit ? '추가 글' : '')}</div>, side,
      ))}
      {side === 'right' && !continuation && (edit || qrs.length > 0) && (
        <div className="r-book-page__qr" style={{ insetInline: PAD, bottom: PAD }}>
          <QrSlot edit={edit} selected={sel === 'qr'} onSlot={onSlot}><QrStrip qrs={qrs} edit={edit} /></QrSlot>
        </div>
      )}
    </div>
    ))}
    {dragPhoto && createPortal(
      <div className="album-editor__ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true"><img src={dragPhoto.src} alt="" /></div>,
      document.body,
    )}
  </>;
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

// 쪽마다 들어가는 워터마크 (미리보기용). 한 펼침면이면 왼쪽·오른쪽 쪽에 각각 하나씩.
function Watermark({ x, pageH }) {
  return (
    <div aria-hidden="true" style={{ position: 'absolute', left: x, top: 0, width: PAGE_W, height: pageH, display: 'grid', placeItems: 'center', pointerEvents: 'none', overflow: 'hidden' }}>
      <span style={{ transform: 'rotate(-20deg)', fontSize: 34, fontWeight: 800, color: 'rgb(59 47 39 / 0.13)', whiteSpace: 'nowrap', letterSpacing: 1 }}>RE 미리보기</span>
    </div>
  );
}

export function SpreadView(props) {
  const { spread, data, book, thumb } = props;
  if (spread.template === 'cover') return <RecipeBookCover book={book} library={data?.photoLibrary} compact={thumb} />;
  return <InteriorSpread {...props} />;
}

// 펼침면은 resolveSpreads에서 정리한 글과 사진을 표시한다.
function InteriorSpread({ spread, data, book, edit = false, thumb = false, sel, onSlot, onBoxChange, onPhotoSwap, photoPicker, trayDropTarget, qrs = [], watermark = false, side }) {
  const paper = PAPER_INFO[book.paper] ?? PAPER_INFO.무광;
  const ratio = SIZE_RATIO[book.size] ?? 1;
  const pageH = Math.round(PAGE_W / ratio);
  const baseW = side ? PAGE_W : PAGE_W * 2;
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
    <div ref={ref} style={{ position: 'relative', width: '100%', aspectRatio: `${baseW} / ${pageH}`, overflow: 'hidden', background: paper.bg, borderRadius: thumb ? 3 : 6, boxShadow: thumb ? '0 0 0 1px #e8dfd3' : '0 6px 18px rgb(0 0 0 / .14), 0 0 0 1px #e8dfd3' }}>
      <div data-side={side} className="r-book-page-content" style={{ position: 'absolute', left: side === 'right' ? -PAGE_W * scale : 0, top: 0, width: PAGE_W * 2, height: pageH, transform: `scale(${scale})`, transformOrigin: 'top left', '--book-resize-handle': edit && scale > 0 ? `${18 / scale}px` : undefined }}>
        <Pages spread={spread} d={data} edit={edit} sel={sel} onSlot={onSlot} onBoxChange={onBoxChange} onPhotoSwap={onPhotoSwap} photoPicker={photoPicker} trayDropTarget={trayDropTarget} qrs={qrs} pageH={pageH} />
        {!side && <div style={{ position: 'absolute', left: PAGE_W - 1, top: 0, width: 2, height: '100%', background: 'linear-gradient(90deg, rgb(0 0 0 / .08), rgb(0 0 0 / .02))', pointerEvents: 'none' }} />}
        {paper.sheen && <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: paper.sheen, pointerEvents: 'none' }} />}
        {watermark && <><Watermark x={0} pageH={pageH} /><Watermark x={PAGE_W} pageH={pageH} /></>}
      </div>
      {/* 속지 질감: 종이결(섬유)을 실제 크기로 한 겹 덮는다. 작은 그림에서는 생략 */}
      {!thumb && <div aria-hidden="true" style={{ position: 'absolute', inset: 0, backgroundImage: paper.tex.join(','), mixBlendMode: 'multiply', opacity: paper.texOpacity, pointerEvents: 'none' }} />}
    </div>
  );
}
