// 레시피 작성 중 임시 상태(계량 승인·QR·이야기·사진 등).
// 서버 연결 전까지는 브라우저(localStorage + IndexedDB)에 임시 저장해서 새로고침해도 남는다. 자세한 건 persist.js.
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_FIX } from './memoFix.js';
import { GAP, INGREDIENTS, QRS, MEASURES, SOURCES, STEPS } from './mock.js';
import { mmss } from './videoRead.js';
import { isExactAmount } from './memoRead.js';
import { allBlobIds, collectBlobIds, deleteBlobs, freezeDraft, getBlob, loadDraft, newId, putBlob, saveDraft } from './persist.js';
import { deleteBookDraft, listBookDrafts, openBookDraft, removeRecipeFromBooks, restoreBookDrafts, startBookDraft, updateBookDraft } from './recipeBookDrafts.js';

const RecipeContext = createContext(null);
const EMPTY_BOOK_HISTORY = { past: [], future: [] };

const stripUrl = (o) => {
  if (!o) return o;
  const { url, ...rest } = o; // blob URL 은 이 탭에서만 유효하므로 저장하지 않고, 불러올 때 파일에서 다시 만든다
  return rest;
};

// 파일을 IndexedDB 에 저장하고, 화면에서 쓸 blob URL 을 만든다. { blobId, url }
const registerBlob = (blob) => {
  const blobId = newId('b');
  putBlob(blobId, blob).catch(() => {});
  return { blobId, url: URL.createObjectURL(blob) };
};

const EMPTY_STUDIO = {
  date: '', time: '', people: 2, bookCopies: 0, bookPostcode: '', bookAddress: '', bookAddressDetail: '',
  bookRecipientName: '', bookRecipientPhone: '', bookDeliveryMemo: '',
  items: [], noExtra: false, recipes: [], ingredientsNote: '', note: '', name: '', phone: '',
  status: 'draft', bookingNo: '',
};

// scope · initial: 통합 책 같은 곳에서 내 레시피북 초안과 섞이지 않게 따로 쓸 때만 넘긴다.
//   scope   저장 이름 (localStorage 키를 따로 쓰고, 내 레시피북의 파일(IndexedDB) 정리는 하지 않는다)
//   initial 저장된 내용이 없을 때 처음 채울 초안 (persist.js 의 저장 형식, version: 1)
export function RecipeProvider({ children, scope = null, initial = null, onDone = null }) {
  const [ready, setReady] = useState(false); // 저장된 내용을 다 불러온 뒤에 화면을 보여준다
  const latestDraft = useRef(null);

  // status: 'check'(확인 필요) | 'approved'
  const [measures, setMeasures] = useState(() => MEASURES.map((m) => ({ ...m, status: 'check', showOriginal: true })));
  // 레시피 이름: 레시피 추가 화면에서 사용자가 직접 쓴다. 비어 있으면 화면에는 '이름 없는 레시피'로 보인다.
  const [recipeName, setRecipeName] = useState('');
  const recipeTitle = recipeName.trim() || '이름 없는 레시피';
  // 앨범에서 고른 영상 [{ id, name, size, blobId, url }]
  const [pickedVideos, setPickedVideosState] = useState([]);

  const setPickedVideos = (files) => {
    setGapDone(false); // 영상을 새로 고르면 다시 분석해야 하므로 보충 상태도 초기화
    const next = files.map((f) => ({ id: newId('pv'), name: f.name, size: f.size, ...registerBlob(f) }));
    setPickedVideosState((prev) => {
      prev.forEach((v) => URL.revokeObjectURL(v.url));
      return next;
    });
  };

  // 영상 한 개 · 메모 사진 한 장만 뺀다. 마지막 하나였으면 그 자료 종류도 '담음'에서 뺀다.
  const removePickedVideo = (id) => {
    setGapDone(false);
    setPickedVideosState((prev) => {
      prev.filter((v) => v.id === id).forEach((v) => URL.revokeObjectURL(v.url));
      const next = prev.filter((v) => v.id !== id);
      if (!next.length) setSources((s) => ({ ...s, video: false }));
      return next;
    });
  };
  const removeOneMemoPhoto = (id) => {
    setMemoPhotos((list) => {
      list.filter((p) => p.id === id).forEach((p) => URL.revokeObjectURL(p.url));
      const next = list.filter((p) => p.id !== id);
      if (!next.length) setSources((s) => ({ ...s, memo: false }));
      return next;
    });
  };
  // '지금까지 담은 자료'에서 한 가지를 통째로 뺀다: 영상 · 메모 · 글 · 녹음
  const removeSource = (k) => {
    if (k === 'video') { setGapDone(false); setPickedVideosState((prev) => { prev.forEach((v) => URL.revokeObjectURL(v.url)); return []; }); }
    if (k === 'memo') setMemoPhotos((list) => { list.forEach((p) => URL.revokeObjectURL(p.url)); return []; });
    if (k === 'voice') setVoiceState((prev) => { if (prev?.url) URL.revokeObjectURL(prev.url); return null; });
    if (k === 'write') setWrittenText(null);
    setSources((s) => ({ ...s, [k]: false }));
  };

  // 앱에서 찍은 영상을 기존 영상 뒤에 덧붙인다 (앨범에서 고를 때의 setPickedVideos 는 통째로 바꾼다)
  const addPickedVideos = (files) => {
    setGapDone(false);
    const next = files.map((f) => ({ id: newId('pv'), name: f.name, size: f.size, ...registerBlob(f) }));
    setPickedVideosState((prev) => [...prev, ...next]);
  };

  // 말로 설명하기 녹음 { blobId, url, sec, transcript } | null
  const [voice, setVoiceState] = useState(null);
  // 서버가 받아 적은(또는 사용자가 고친) 글로 바꾼다. 녹음 파일은 그대로 둔다.
  const setVoiceTranscript = (text) => setVoiceState((v) => (v ? { ...v, transcript: text } : v));
  const setVoiceRecording = (rec) => {
    const next = rec ? { sec: rec.sec, transcript: rec.transcript, ...registerBlob(rec.blob) } : null;
    setVoiceState((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return next;
    });
  };

  // 소리가 안 들리는 구간의 장면 종류. 사용자가 영상을 보고 고른다. null 이면 아직 안 고른 것.
  const [gapScene, setGapScene] = useState(null);
  // QR 하이라이트: QR 하나에 구간은 하나만 둔다. { [qrId]: 구간 목록 }. 저장한 적 없는 QR 은 AI 추천 기본값을 쓴다.
  const [qrHighlights, setQrHighlights] = useState({});
  const [extraQrs, setExtraQrs] = useState([]); // "+ QR 추가"로 새로 만든 QR
  // QR 의 하이라이트를 어느 영상에서 골랐는지 { [qrId]: 영상 id }. 레시피에 담긴 영상이 여러 개라 QR 마다 고른다.
  const [qrVideos, setQrVideos] = useState({});
  const saveQrVideo = (qrId, videoId) => setQrVideos((m) => ({ ...m, [qrId]: videoId }));
  // QR 아래 문구 { [qrId]: { custom: boolean, text: string } }. 없으면 추천 문구 첫 번째.
  const [qrCaptions, setQrCaptions] = useState({});
  const setQrCaption = (qrId, v) => setQrCaptions((m) => ({ ...m, [qrId]: v }));
  // QR 에 쓸 수 있도록 올려 둔 녹음 목록 [{ id, name, blobId, url, duration, source }]
  const [voiceLib, setVoiceLib] = useState([]);
  // item: { name, blob, duration, source } → 목록에 추가하고, 화면에서 바로 쓸 수 있는 항목({ id, name, blobId, url, ... })을 돌려준다
  const addVoiceLib = ({ blob, ...rest }) => {
    const item = { id: newId('v'), ...rest, ...registerBlob(blob) };
    setVoiceLib((l) => [...l, item]);
    return item;
  };
  const removeVoiceLib = (id) => setVoiceLib((l) => l.filter((x) => x.id !== id));
  // 책 편집에서 "새 QR 만들기"로 나갔을 때 { idx, label }. 이 값이 있는 동안 만든 QR 은 그 쪽에 바로 놓이고, 저장하면 책 편집으로 돌아간다.
  const [bookReturn, setBookReturn] = useState(null);
  // QR 을 만들(또는 확인한) 때의 레시피 상태 { [qrId]: 서명 }. 지금 서명과 다르면 "QR 을 만든 뒤 레시피가 수정됐다"는 뜻이다.
  const [qrChecked, setQrChecked] = useState({});
  const [qrModes, setQrModes] = useState({}); // { [qrId]: '하이라이트' | '전체 영상' }  QR 하나에는 둘 중 하나만 담는다
  const [recipeCategory, setRecipeCategory] = useState('국·찌개');
  const [bookViewMode, setBookViewMode] = useState('spread');
  const [bookDrafts, setBookDrafts] = useState(() => restoreBookDrafts());
  const { id: activeBookId, book, bookPick, qrPlaces, paid, delivery, qty, updatedAt: bookUpdatedAt } = bookDrafts.active;
  const [bookHistories, setBookHistories] = useState({});
  const bookHistory = bookHistories[activeBookId] ?? EMPTY_BOOK_HISTORY;
  const setBookHistory = (update) => setBookHistories((histories) => ({
    ...histories,
    [activeBookId]: typeof update === 'function' ? update(histories[activeBookId] ?? EMPTY_BOOK_HISTORY) : update,
  }));
  const updateBook = (field, update) => {
    const now = Date.now();
    setBookDrafts((state) => updateBookDraft(state, field, update, now));
  };
  const setBook = (update) => updateBook('book', update);
  const setBookPick = (update) => updateBook('bookPick', update);
  const setPaid = (update) => updateBook('paid', update);
  const setDelivery = (update) => updateBook('delivery', update);
  const setQty = (update) => updateBook('qty', update);
  const makeNewBook = () => {
    const id = newId('book-');
    setBookDrafts((state) => startBookDraft(state, id));
    setBookReturn(null);
  };
  // 지운 예시 레시피 key('m2' …). 목록과 책에서 보이지 않는다.
  const [hiddenRecipes, setHiddenRecipes] = useState([]);
  // 완료된 예시 레시피를 고친 내용 { [key]: { title, meta, ingredients:[{name,amount}], steps:[string] } }. 없으면 원래 내용을 쓴다.
  const [recipeEdits, setRecipeEdits] = useState({});
  const saveRecipeEdit = (key, edit) => setRecipeEdits((m) => ({ ...m, [key]: edit }));
  const resetRecipeEdit = (key) => setRecipeEdits((m) => { const { [key]: _, ...rest } = m; return rest; });
  // 레시피 삭제. 내가 만들던 레시피('cur')는 작성 내용(영상·메모·글·QR 등)을 비우고, 예시 레시피는 목록에서 숨긴다. 책에서도 함께 빠진다.
  const deleteRecipe = (key) => {
    if (key !== 'cur') {
      setHiddenRecipes((list) => (list.includes(key) ? list : [...list, key]));
      setBookDrafts((state) => removeRecipeFromBooks(state, key));
      return;
    }
    // 책 정보와 지운 예시 목록만 남기고 저장한 뒤 새로고침한다. (나머지 작성 내용은 새로 시작)
    const books = removeRecipeFromBooks(bookDrafts, 'cur');
    freezeDraft();
    try {
      localStorage.setItem('recipe-draft-v1', JSON.stringify({
        version: 1,
        hiddenRecipes,
        recipeEdits,
        activeBookId: books.active.id,
        book: books.active.book,
        bookPick: books.active.bookPick,
        qrPlaces: books.active.qrPlaces,
        paid: books.active.paid,
        delivery: books.active.delivery,
        qty: books.active.qty,
        bookUpdatedAt: books.active.updatedAt,
        savedBookDrafts: books.saved,
      }));
    } catch { /* 저장하지 못하면 새로고침 뒤에도 그대로 남을 수 있다 */ }
    window.location.replace('/recipe/list');
  };
  const deleteBook = (id) => {
    setBookDrafts((state) => deleteBookDraft(state, id, newId('book-')));
    setBookHistories(({ [id]: _removed, ...rest }) => rest);
    setBookReturn(null);
  };
  const resumeBook = (id) => {
    setBookDrafts((state) => openBookDraft(state, id));
    setBookReturn(null);
  };
  // 목소리 QR: { [qrId]: { name, clipName, blobId, url, from, to, duration, mode } }
  const [qrVoices, setQrVoices] = useState({});
  const saveQrVoice = (qrId, data) => setQrVoices((m) => ({ ...m, [qrId]: data }));
  const setQrMode = (qrId, mode) => setQrModes((m) => ({ ...m, [qrId]: mode }));
  const setQrPlace = (qrId, page) =>
    updateBook('qrPlaces', (m) => {
      if ((m[qrId] ?? null) === (page ?? null)) return m;
      const n = { ...m };
      if (page) n[qrId] = page;
      else delete n[qrId];
      return n;
    });
  const saveQrHighlight = (qrId, list) => setQrHighlights((m) => ({ ...m, [qrId]: list }));
  const addQr = (qr) => {
    setExtraQrs((l) => [...l.filter((x) => x.id !== qr.id), qr]);
    setQrChecked((m) => ({ ...m, [qr.id]: recipeSig(qr.recipe) })); // 만든 시점의 레시피 상태를 기억해 둔다
    if (bookReturn) setQrPlace(qr.id, bookReturn.label); // 책 편집에서 만들었다면 그 쪽에 바로 놓는다
  };
  // 이야기·사진: 가족 이야기는 여러 개 쓸 수 있다 [{ id, title, body, origin, photos }]. 사진(photos)은 이야기마다 따로 고른다.
  const [stories, setStories] = useState([]);
  const saveStory = (s) => setStories((l) => (l.some((x) => x.id === s.id) ? l.map((x) => (x.id === s.id ? s : x)) : [...l, s]));
  const removeStory = (id) => setStories((l) => l.filter((x) => x.id !== id));
  // 앨범에서 고르거나 카메라로 찍은 사진 [{ id, label, blobId, url }]
  const [extraPhotos, setExtraPhotos] = useState([]);
  const addExtraPhoto = (blob, label, id = newId('x')) => {
    if (extraPhotos.some((photo) => photo.id === id)) return id;
    const item = { id, label, ...registerBlob(blob) };
    setExtraPhotos((l) => [...l, item]);
    return item.id; // 호출한 화면이 바로 선택할 수 있게 id 를 돌려준다
  };
  const removeExtraPhoto = (id) => {
    const t = extraPhotos.find((p) => p.id === id);
    if (t) URL.revokeObjectURL(t.url);
    setExtraPhotos((l) => l.filter((p) => p.id !== id));
  };
  // 손글씨 메모로 찍거나 앨범에서 고른 사진 [{ id, label, blobId, url }]
  const [memoPhotos, setMemoPhotos] = useState([]);
  // AI 가 메모 사진에서 읽은 내용 { sig, servings, ingredients, steps, tip, failed }. sig 는 읽을 때의 사진 목록(바뀌면 다시 읽는다)
  const [memoReading, setMemoReading] = useState(null);
  // 스튜디오 촬영 예약 { date, time, people, recipes, ingredientsNote, note, name, phone, status('draft'|'paid'|'canceled'), bookingNo, ... }
  const [studio, setStudio] = useState(EMPTY_STUDIO);
  const updateStudio = (patch) => setStudio((s) => ({ ...s, ...patch }));
  const resetStudio = () => setStudio(EMPTY_STUDIO);
  // AI 가 영상에서 읽은 내용 { sig, videos, servings, ingredients, steps, tip, tipAt, failed, hadSpeech }. sig 는 읽을 때의 영상 목록
  const [videoReading, setVideoReading] = useState(null);
  // 영상별로 사용자가 고친 장면 구간 { [videoId]: [{ id, scene, from, to, len, note }] }. 없으면 AI 가 나눈 그대로 보여준다.
  const [videoSegs, setVideoSegsState] = useState({});
  const setVideoSegs = (id, segs) => setVideoSegsState((m) => ({ ...m, [id]: segs }));
  const videoSig = pickedVideos.map((v) => v.id).join(',');
  const videoReadingValid = Boolean(videoReading && videoReading.sig === videoSig && pickedVideos.length);
  const memoSig = memoPhotos.map((p) => p.id).join(',');
  const memoReadingValid = Boolean(memoReading && memoReading.sig === memoSig && memoPhotos.length);
  const [memoFix, setMemoFix] = useState(DEFAULT_FIX);
  // 메모에서 읽은 모호한 양 → 계량 확인 항목. 이미 승인한 항목은 그대로 둔다.
  useEffect(() => {
    if (!ready) return;
    setMeasures((list) => {
      const rebuild = (kind, reading) => {
        const old = Object.fromEntries(list.filter((m) => m.kind === kind).map((m) => [m.id, m]));
        return measuresOf(reading, kind).map((m) => (old[m.id] && old[m.id].original === m.original ? old[m.id] : m));
      };
      return [...list.filter((m) => m.kind !== 'memo' && m.kind !== 'video'), ...rebuild('memo', memoReading), ...rebuild('video', videoReading)];
    });
  }, [memoReading, videoReading, ready]); // 메모 사진 보정 설정(테두리·기울기·색상·그림자·원본 그대로)
  const addMemoPhoto = (blob, label) => {
    const item = { id: newId('m'), label, ...registerBlob(blob) };
    setMemoPhotos((l) => [...l, item]);
    return item.id;
  };
  const removeMemoPhoto = (id) => {
    const t = memoPhotos.find((p) => p.id === id);
    if (t) URL.revokeObjectURL(t.url);
    setMemoPhotos((l) => l.filter((p) => p.id !== id));
  };
  // 소리가 작은 구간을 보충(말·글)하거나 구간 수정으로 고쳤는지. 끝나면 정리 결과의 안내가 사라진다.
  const [gapDone, setGapDone] = useState(false);

  // AI 정리 결과에서 사용자가 고칠 수 있는 재료(계량이 없는 항목)와 조리 순서
  const [ingredients, setIngredients] = useState(() => INGREDIENTS.map((x) => ({ ...x })));
  const [steps, setSteps] = useState(() => STEPS.map((x, i) => ({ ...x, em: i === 3 })));

  // ---- 이 레시피에 담긴 자료: 사용자가 실제로 한 방법만 담긴다 ----
  // video 영상 · memo 손글씨 메모 · write 질문에 답하며 쓴 글 · voice 말로 설명한 녹음
  const [sources, setSources] = useState({ video: false, memo: false, write: false, voice: false });
  const realVideo = sources.video && pickedVideos.length > 0; // 앨범에서 실제로 고른 영상은 서버 AI 가 읽는다
  // 영상에서 AI 가 찾은 "소리가 작은 부분"(첫 번째). 보충 화면들이 읽는 GAP 값도 이것으로 맞춰 둔다.
  const gapInfo = useMemo(() => {
    if (!pickedVideos.length || !videoReadingValid) return null;
    for (let i = 0; i < pickedVideos.length; i += 1) {
      const q = videoReading.videos?.find((x) => x.id === pickedVideos[i].id)?.quiet?.[0];
      if (q) return { videoIndex: i, videoId: pickedVideos[i].id, from: mmss(q.from), to: mmss(q.to), fromSec: q.from, toSec: q.to };
    }
    return null;
  }, [videoReadingValid, videoReading, pickedVideos]);
  useEffect(() => {
    if (gapInfo) Object.assign(GAP, { ...gapInfo, reason: '소리가 작아서 AI가 내용을 알아듣지 못했어요' }); // 샘플 값을 실제 값으로 바꿔 둔다
  }, [gapInfo]);
  const mockBacked = sources.video && !realVideo; // 샘플 영상(고른 영상이 없을 때)만 목업 결과(계량·시간)가 붙는다
  const aiBacked = sources.video || sources.memo || sources.voice; // 영상·메모·녹음이 있어야 AI 가 계량을 추정한다 (글만 쓴 레시피는 추정할 계량이 없다)
  // 재료·조리 순서가 어디서 왔는지: 'mock'(영상·메모 목업 결과) | 'written'(직접 쓴 글에서 뽑음)
  const [listsFrom, setListsFrom] = useState('mock');
  const [servings, setServings] = useState(''); // 글에 적은 몇 인분 (예: "4인분")
  // 직접 쓴 글 원문 { servings, ingredients, steps }. 영상·메모·녹음과 섞을 때 AI 가 합치는 재료로 쓴다.
  const [writtenText, setWrittenText] = useState(null);
  // 서버 AI 가 영상·메모·녹음 결과와 글을 합친 결과를 반영한다
  const applyMerged = (m) => {
    // 메모에서 읽은 모호한 양(계량 확인 항목)을 이름이 같은 재료에 연결한다
    const free = measuresOf(sources.memo ? memoReading : null, 'memo');
    const take = (name) => {
      const k = free.findIndex((f) => name && (f.name === name || f.name.includes(name) || name.includes(f.name)));
      return k >= 0 ? free.splice(k, 1)[0].id : '';
    };
    // 메모에 숫자·단위로 정확히 적힌 양이 있으면 영상에서 짐작해 둔 '확인 필요' 계량 대신 메모의 양을 쓴다 (그 계량은 승인 처리)
    const settled = [];
    setIngredients(m.ingredients.map((x) => {
      const fromMemo = x.from.includes('메모');
      if (fromMemo && isExactAmount(x.amount)) {
        if (x.id) settled.push(x.id);
        return { name: x.name, amount: x.amount, src: x.from.join('·') || '메모' };
      }
      const id = x.id || (fromMemo ? take(x.name) : '');
      return { ...(id ? { id } : {}), name: x.name, amount: x.amount || undefined, src: x.from.join('·') || '영상' };
    }));
    if (settled.length) setMeasures((list) => list.map((ms) => (settled.includes(ms.id) ? { ...ms, status: 'approved' } : ms)));
    setSteps(m.steps.map((x) => ({ t: x.t, at: x.at, em: false })));
    if (m.servings) setServings(m.servings);
    setListsFrom('merged');
  };
  // 실제 영상을 올렸는데 아직 AI 정리를 거치지 않았으면(임시저장 상태), 목업 대신 영상에서 읽은 재료·순서를 쓴다.
  // 영상 분석이 끝나기 전에는 목업 재료가 보이지 않게 비워 둔다. 이후 AI 정리가 돌면 합친 결과로 다시 바뀐다.
  useEffect(() => {
    if (!ready || !realVideo || listsFrom !== 'mock') return;
    if (!videoReadingValid) {
      setIngredients([]);
      setSteps([]);
      return;
    }
    setIngredients(videoReading.ingredients.map((x, i) => ({ ...(x.check ? { id: `video-${i}` } : {}), name: x.name, amount: x.written || x.estimate || undefined, src: '영상' })));
    setSteps(videoReading.steps.map((x) => ({ t: x.t, at: x.at, em: false })));
    if (videoReading.servings) setServings(videoReading.servings);
    setListsFrom('video');
  }, [ready, realVideo, listsFrom, videoReadingValid, videoReading]);
  const markSource = (k) => {
    setSources((s) => (s[k] ? s : { ...s, [k]: true }));
    // 글로 만든 재료·순서가 있는데 영상·메모·녹음이 더해지면 AI 가 정리한 결과로 바꾼다
    if (k === 'video' && listsFrom === 'written') {
      setIngredients(INGREDIENTS.map((x) => ({ ...x })));
      setSteps(STEPS.map((x, i) => ({ ...x, em: i === 3 })));
      setListsFrom('mock');
    }
  };
  // 질문에 답해 쓴 글에서 재료와 조리 순서를 뽑는다 (영상·메모·녹음이 없는 레시피일 때)
  // parsed: 서버 AI 가 정리한 { servings, ingredients, steps }. 없으면(서버 실패·키 없음) 쉼표·줄바꿈 규칙으로 나눈다.
  const applyWritten = (a, parsed) => {
    const ing = parsed?.ingredients?.length
      ? parsed.ingredients.map((x) => ({ name: x.name, amount: x.amount, src: '직접 쓴 글' }))
      : splitItems(a.ingredients).map(parseIngredient);
    const stp = (parsed?.steps?.length ? parsed.steps : splitSteps(a.steps)).map((t) => ({ t, at: '', em: false }));
    setIngredients(ing);
    setSteps(stp);
    setServings((parsed?.servings || a.servings || '').trim());
    setListsFrom('written');
  };
  // 질문에 답하며 쓰는 중인 내용 { [key]: { answers, i } }. 녹음 화면에 갔다 와도 처음 질문으로 돌아가지 않게 한다.
  const [writeDrafts, setWriteDrafts] = useState({});
  const setWriteDraft = (key, v) =>
    setWriteDrafts((m) => {
      const n = { ...m };
      if (v) n[key] = v;
      else delete n[key];
      return n;
    });
  const videoCount = pickedVideos.length || SOURCES.videos.length; // 앨범에서 고른 영상이 없으면 샘플 영상 개수
  // "영상 3개 · 손글씨 메모 1장" 처럼 담긴 자료를 한 줄로
  const sourceLabel = [
    sources.video && `영상 ${videoCount}개`,
    sources.memo && `손글씨 메모 ${memoPhotos.length || SOURCES.memos.length}장`,
    sources.voice && '녹음 1개',
    sources.write && '직접 쓴 글',
  ].filter(Boolean).join(' · ');

  // ---- 브라우저 임시 저장: 처음 열 때 불러오기 ----
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const d = loadDraft(scope) ?? initial;
      if (d && d.version === 1) {
        // 파일(blobId)을 IndexedDB 에서 꺼내 이 탭에서 쓸 blob URL 로 되살린다
        const urls = {};
        for (const id of collectBlobIds(d)) {
          try {
            const b = await getBlob(id);
            if (b) urls[id] = URL.createObjectURL(b);
          } catch {
            /* 파일을 못 읽으면 그 항목만 건너뛴다 */
          }
        }
        if (cancelled) return;
        const withUrl = (x) => (x && urls[x.blobId] ? { ...x, url: urls[x.blobId] } : null);
        if (d.measures) setMeasures(d.measures);
        if (typeof d.recipeName === 'string') setRecipeName(d.recipeName);
        setBookDrafts(restoreBookDrafts(d));
        setHiddenRecipes(Array.isArray(d.hiddenRecipes) ? d.hiddenRecipes : []);
        setRecipeEdits(d.recipeEdits && typeof d.recipeEdits === 'object' ? d.recipeEdits : {});
        setPickedVideosState((d.pickedVideos ?? []).map(withUrl).filter(Boolean));
        setVoiceState(withUrl(d.voice));
        setGapScene(d.gapScene ?? null);
        setGapDone(Boolean(d.gapDone));
        setQrHighlights(d.qrHighlights ?? {});
        setExtraQrs(d.extraQrs ?? []);
        setQrVideos(d.qrVideos ?? {});
        setQrCaptions(d.qrCaptions ?? {});
        setVoiceLib((d.voiceLib ?? []).map(withUrl).filter(Boolean));
        setQrModes(d.qrModes ?? {});
        if (d.recipeCategory) setRecipeCategory(d.recipeCategory);
        if (d.qrChecked) setQrChecked(d.qrChecked);
        setQrVoices(Object.fromEntries(Object.entries(d.qrVoices ?? {}).map(([k, v]) => [k, withUrl(v)]).filter(([, v]) => v)));
        // 예전 저장본(이야기 하나)도 이어서 쓸 수 있게 목록으로 바꿔 둔다
        setStories(d.stories ?? (d.story ? [{ id: 's-legacy', ...d.story }] : []));
        setExtraPhotos((d.extraPhotos ?? []).map(withUrl).filter(Boolean));
        setMemoPhotos((d.memoPhotos ?? []).map(withUrl).filter(Boolean));
        if (d.memoFix) setMemoFix({ ...DEFAULT_FIX, ...d.memoFix });
        if (d.memoReading) setMemoReading(d.memoReading);
        if (d.studio) setStudio({ ...EMPTY_STUDIO, ...d.studio });
        if (d.videoReading) setVideoReading(d.videoReading);
        if (d.videoSegs) setVideoSegsState(d.videoSegs);
        if (d.sources) setSources(d.sources);
        if (d.listsFrom) setListsFrom(d.listsFrom);
        if (d.writtenText) setWrittenText(d.writtenText);
        if (typeof d.servings === 'string') setServings(d.servings);
        setWriteDrafts(d.writeDrafts ?? {});
        if (d.ingredients) setIngredients(d.ingredients);
        if (d.steps) setSteps(d.steps);
      }
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // ---- 브라우저 임시 저장: 바뀔 때마다 저장 (0.3초 모아서) ----
  useEffect(() => {
    const flush = () => {
      if (latestDraft.current) saveDraft(latestDraft.current, scope);
    };
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, []);

  useEffect(() => {
    if (!ready) return undefined;
    const snapshot = {
      version: 1,
      measures,
      recipeName,
      delivery,
      qty,
      pickedVideos: pickedVideos.map(stripUrl),
      voice: stripUrl(voice),
      gapScene,
      gapDone,
      qrHighlights,
      extraQrs,
      qrVideos,
      qrCaptions,
      voiceLib: voiceLib.map(stripUrl),
      qrModes,
      qrPlaces,
      recipeCategory,
      paid,
      qrChecked,
      bookPick,
      book,
      activeBookId,
      bookUpdatedAt,
      savedBookDrafts: bookDrafts.saved,
      hiddenRecipes,
      recipeEdits,
      qrVoices: Object.fromEntries(Object.entries(qrVoices).map(([k, v]) => [k, stripUrl(v)])),
      stories,
      extraPhotos: extraPhotos.map(stripUrl),
      memoPhotos: memoPhotos.map(stripUrl),
      memoFix,
      memoReading,
      studio,
      videoReading,
      videoSegs,
      sources,
      listsFrom,
      writtenText,
      servings,
      writeDrafts,
      ingredients,
      steps,
    };
    latestDraft.current = snapshot;
    const t = setTimeout(() => {
      if (!saveDraft(snapshot, scope)) return;
      if (scope) return; // 따로 쓰는 초안은 내 레시피북의 파일을 정리하지 않는다
      allBlobIds().then((ids) => {
        const used = collectBlobIds(latestDraft.current);
        return deleteBlobs(ids.filter((id) => !used.has(id)));
      }).catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [ready, hiddenRecipes, recipeEdits, measures, recipeName, delivery, qty, pickedVideos, voice, gapScene, gapDone, qrHighlights, extraQrs, qrVideos, qrCaptions, voiceLib, qrModes, qrPlaces, qrVoices, stories, extraPhotos, memoPhotos, memoFix, memoReading, studio, videoReading, videoSegs, recipeCategory, bookPick, book, bookDrafts, bookReturn, paid, qrChecked, sources, listsFrom, writtenText, servings, writeDrafts, ingredients, steps]);

  // QR 이름: 직접 이름을 쓰지 않고 만든 QR(auto)은 담긴 구간 이름을 그대로 QR 이름으로 쓴다. 구간 이름을 고치면 따라 바뀐다.
  const qrTitleOf = (q) => {
    if (!q.auto) return q.title;
    if ((q.kind ?? 'video') === 'voice') {
      const v = qrVoices[q.id];
      return v ? v.clipName || v.name : q.title;
    }
    const c = (qrHighlights[q.id] ?? []).find((h) => h.on);
    return c ? c.t : q.title;
  };

  // 레시피 서명: 레시피 내용(이름·재료·순서)과 영상 목록이 바뀌면 달라진다. 지금 만들던 레시피만 실제로 바뀐다(다른 레시피는 샘플).
  const recipeSig = (key) => {
    if (key && key !== 'cur') return 'static';
    const str = JSON.stringify({ n: recipeName, i: ingredients.map((x) => [x.name, x.amount]), s: steps.map((x) => x.t), v: pickedVideos.map((x) => x.id) });
    let h = 5381;
    for (let i = 0; i < str.length; i += 1) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
    return String(h);
  };
  const qrRecipeOf = (id) => extraQrs.find((q) => q.id === id)?.recipe;
  const registeredQrs = [...QRS.filter((qr) => !pickedVideos.length || qrVideos[qr.id] || qrVoices[qr.id]), ...extraQrs];
  // 기준값이 없는 QR(옛 QR·처음 보는 QR)은 지금 상태를 기준으로 삼는다
  useEffect(() => {
    if (!ready) return;
    const ids = [...QRS, ...extraQrs].map((q) => q.id).filter((id) => qrChecked[id] === undefined);
    if (ids.length) setQrChecked((m) => ({ ...Object.fromEntries(ids.map((id) => [id, m[id] ?? recipeSig(qrRecipeOf(id))])), ...m }));
  }, [ready, extraQrs]); // eslint-disable-line react-hooks/exhaustive-deps

  const value = useMemo(() => {
    // 영상·메모·녹음이 없는 레시피(글만 쓴 경우)는 AI 가 추정한 계량이 없어서 확인할 계량도 없다
    // 영상 샘플 계량은 영상이 있을 때만, 메모에서 읽은 계량은 메모가 있을 때만 보인다
    const visibleMeasures = measures.filter((m) => (m.kind === 'memo' ? (sources.memo || memoPhotos.length > 0) : m.kind === 'video' ? realVideo : mockBacked));
    const pending = visibleMeasures.filter((m) => m.status === 'check');
    return {
      measures: visibleMeasures,
      pending,
      recipeName,
      setRecipeName,
      recipeTitle,
      delivery,
      setDelivery,
      qty,
      setQty,
      pickedVideos,
      setPickedVideos,
      addPickedVideos,
      voice,
      gapScene,
      qrHighlights,
      voiceLib,
      qrTitleOf,
      addVoiceLib,
      removeVoiceLib,
      qrModes,
      qrCaptions,
      setQrCaption,
      qrVideos,
      saveQrVideo,
      registeredQrs,
      qrVoices,
      saveQrVoice,
      qrPlaces,
      setQrMode,
      setQrPlace,
      bookReturn,
      setBookReturn,
      paid,
      setPaid,
      isQrUnlocked: (id) => paid || bookDrafts.saved.some((draft) => draft.paid && draft.qrPlaces[id]),
      qrStale: (q) => qrChecked[q.id] !== undefined && qrChecked[q.id] !== recipeSig(q.recipe),
      ackQr: (id) => setQrChecked((m) => ({ ...m, [id]: recipeSig(qrRecipeOf(id)) })),
      recipeCategory,
      setRecipeCategory,
      bookPick,
      setBookPick,
      savedBooks: listBookDrafts(bookDrafts),
      makeNewBook,
      deleteBook,
      deleteRecipe,
      hiddenRecipes,
      recipeEdits,
      saveRecipeEdit,
      resetRecipeEdit,
      resumeBook,
      bookViewMode,
      setBookViewMode,
      bookHistory,
      setBookHistory,
      book,
      setBook,
      extraQrs,
      saveQrHighlight,
      addQr,
      stories,
      saveStory,
      removeStory,
      memoPhotos,
      memoFix,
      setMemoFix,
      memoReading,
      setMemoReading,
      studio,
      updateStudio,
      resetStudio,
      memoReadingValid,
      memoSig,
      videoReading,
      setVideoReading,
      videoSegs,
      setVideoSegs,
      gapInfo,
      videoReadingValid,
      realVideo,
      addMemoPhoto,
      removeMemoPhoto,
      extraPhotos,
      addExtraPhoto,
      removeExtraPhoto,
      gapDone,
      setGapDone,
      ingredients,
      setIngredients,
      steps,
      setSteps,
      sources,
      aiBacked,
      mockBacked,
      markSource,
      applyWritten,
      applyMerged,
      writtenText,
      setWrittenText,
      removeSource,
      removePickedVideo,
      removeOneMemoPhoto,
      servings,
      sourceLabel,
      videoCount,
      writeDrafts,
      setWriteDraft,
      setGapScene,
      setVoiceRecording,
      setVoiceTranscript,
      updateMeasure: (id, patch) => setMeasures((list) => list.map((m) => (m.id === id ? { ...m, ...patch } : m))),
      approve: (id, patch = {}) => setMeasures((list) => list.map((m) => (m.id === id ? { ...m, ...patch, status: 'approved' } : m))),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hiddenRecipes, recipeEdits, measures, recipeName, delivery, qty, pickedVideos, voice, gapScene, gapDone, qrHighlights, extraQrs, voiceLib, qrModes, qrCaptions, qrVideos, qrVoices, qrPlaces, stories, extraPhotos, memoPhotos, memoFix, memoReading, studio, videoReading, videoSegs, recipeCategory, bookPick, bookViewMode, book, bookDrafts, bookHistory, bookReturn, paid, qrChecked, sources, listsFrom, writtenText, servings, writeDrafts, ingredients, steps]);

  // scope 가 있으면(통합 책 안에서 열린 편집기) 장바구니 대신 「편집 완료」로 책에 돌아가도록 embedded 를 알려 준다.
  const contextValue = useMemo(() => ({ ...value, embedded: scope ? { onDone } : null }), [value, scope, onDone]);

  if (!ready) return null; // 저장된 내용을 불러오는 짧은 순간

  return <RecipeContext.Provider value={contextValue}>{children}</RecipeContext.Provider>;
}

export function useRecipe() {
  const ctx = useContext(RecipeContext);
  if (!ctx) throw new Error('useRecipe 는 RecipeLayout 안에서만 쓴다');
  return ctx;
}

// ---- 질문에 답해 쓴 글 → 재료·조리 순서 ----
// "신김치 반포기, 돼지고기 한 근" 처럼 쉼표·줄바꿈으로 나눈다
function splitItems(text) {
  return String(text ?? '')
    .split(/[,\n、·]+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 40);
}

// "신김치 300g" → { name: '신김치', amount: '300g' }. 양을 못 찾으면 이름만 넣고 양은 비워 둔다(눌러서 직접 적는다).
function parseIngredient(text) {
  const m = text.match(/^(.+?)\s+((?:약\s*)?[\d½¼¾][\d./]*\s*\S*|한\s*\S+|반\s*\S+|두\s*\S+)$/);
  return { name: m ? m[1] : text, amount: m ? m[2] : '', src: '직접 쓴 글' };
}

// "1. 볶는다 2. 끓인다" 같은 번호·점·줄바꿈을 정리해 단계로 나눈다
function splitSteps(text) {
  const lines = String(text ?? '')
    .split(/\n+/)
    .map((l) => l.replace(/^\s*(?:\d+[.)]|[①-⑩]|[-•*])\s*/, '').trim())
    .filter(Boolean);
  const parts = lines.length > 1 ? lines : (lines[0] ?? '').split(/(?<=[.!?。])\s+/).map((l) => l.trim()).filter(Boolean);
  return parts.slice(0, 30);
}

// ---- 메모에서 읽은 모호한 양 → 계량 확인 항목 ----
// "약 900g (1근=600g 기준)" → { amount: 900, unit: 'g' }. 숫자로 못 바꾸는 표현("재료가 잠길 정도")은 null.
function parseEstimate(est) {
  const m = String(est ?? '').match(/(\d+(?:\.\d+)?)\s*(kg|ml|l|g|큰술|작은술|컵|개|줌|숟가락|스푼)/i);
  if (!m) return null;
  let amount = Number(m[1]);
  let unit = m[2].toLowerCase();
  if (unit === 'kg') { amount *= 1000; unit = 'g'; }
  if (unit === 'l') { amount *= 1000; unit = 'ml'; }
  return { amount, unit };
}

function measuresOf(reading, kind) {
  return (reading?.ingredients ?? [])
    .map((x, i) => ({ x, i }))
    .filter(({ x }) => x.check && !(kind === 'memo' && isExactAmount(x.written)))
    .map(({ x, i }) => {
      const p = parseEstimate(x.estimate);
      return {
        id: `${kind}-${i}`,
        kind,
        name: x.name || x.raw,
        original: x.written || x.raw || x.name,
        amount: p ? p.amount : 0,
        unit: p ? p.unit : 'ml',
        numeric: Boolean(p),
        estimate: x.estimate,
        hint: '',
        quote: x.quote || x.raw || '',
        at: x.at || '',
        status: 'check',
        showOriginal: true,
      };
    });
}
