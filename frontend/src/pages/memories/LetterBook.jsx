import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { deliveryTypeOf, useStartCheckout } from '../../features/checkout/useStartCheckout.js'; // 내 기록 · 결제 파트: 제작 정보 확인 → 결제
import { useAddToCart } from '../cart/useAddToCart.js'; // 장바구니: 결제 전 책 담기
import LetterTutorialArt from './LetterTutorialArt.jsx';
import ImageCrop from './ImageCrop.jsx';
import LetterCollection from './LetterCollection.jsx';
import OcrStatus from './OcrStatus.jsx';
import LetterPage from './LetterPage.jsx';
import { LetterStory, LetterStoryEditor } from './LetterStory.jsx';
import { hasWorkingContent } from './letterStories.js';
import { readFile, useLocalRecord } from './draft.js';
import PublishButton from './PublishButton.jsx';
import PrintBook from './PrintBook.jsx';
import { useQuery } from '@tanstack/react-query';
import { fetchPublication, publicationKeys } from '../../api/memoryPublication.api.js';
import { fetchMemoryBackup, saveMemoryBackup } from '../../api/memoryBackup.api.js';
import { readRecord, writeRecord } from './localStore.js';
import IntegratedReturnToast from '../book/IntegratedReturnToast.jsx';
import { LETTER_BOOK_DRAFT_KEY } from '../book/integratedRecipe.js';
import '../book/IntegratedBookMaker.css';
import { supabase } from '../../lib/supabase.js';
import { LETTER_BOOK_CLASSIC, letterBookOrderConfiguration, validQuantity } from './productSpecs.js';
import LetterCover, { LetterCoverEditor } from './LetterCover.jsx';
import LetterPaperPicker from './LetterPaperPicker.jsx';
import './Memories.css';

const blankLetter = () => ({ id: crypto.randomUUID(), type: '손편지', method: '사진', title: '', author: '', recipient: '', date: '', text: '', storyBefore: '', storyAfter: '', files: [], sides: [], inclusion: '원본만', font: '기본', fontSize: '책 설정 따름', layout: '이미지 먼저', relatedPhotos: [], qrRequested:false, qrMedia:null, status: '직접 입력' });
const initialBook = { specVersion:'classic-v1', coverLayout: {}, coverMaterial: 'hard', chapterMode: '없음', title: '우리 가족의 편지들', subtitle:'', template: '클래식', cover: null, fontSize: '보통', letters: [], format: '디지털 서간집', note: '', printOptions: { quantity: 2 } };
const defaultPrintOptions = { quantity: LETTER_BOOK_CLASSIC.minimumQuantity };
const MAX_CART_QUANTITY = 10;
const validPrintQuantity = value => validQuantity(value, LETTER_BOOK_CLASSIC.minimumQuantity) && Number(value) <= MAX_CART_QUANTITY;
const tutorials = [['편지를 한곳에 모아요','손편지 사진과 메시지 캡처를 함께 선택해요.'], ['편지를 한 장씩 정리해요','사진 그대로 담거나 글자를 인식해 정리해요.'], ['사진과 이야기를 더해요','편지 사이에 사진과 직접 쓴 글을 넣어요.'], ['책을 넘기며 확인해요','예상 모습을 살펴보고 원하는 항목을 수정해요.']];
function Choices({ values, value, set }) { return <div className="memory__choices">{values.map(v => <button type="button" key={v} className="memory__choice" aria-pressed={value === v} onClick={() => set(v)}>{v}</button>)}</div>; }
function Field({ label, children }) { return <label className="memory__field">{label}{children}</label>; }
function LetterProgress({ step }) {
  return <nav className="letter-collection__progress" aria-label="서간집 제작 단계">{['모아요', '정리해요', '꾸며요', '완성해요'].map((name, index) => <span key={name} className={index === step ? 'is-current' : ''} aria-current={index === step ? 'step' : undefined}><i>{String(index + 1).padStart(2, '0')}</i>{name}</span>)}</nav>;
}
function Reader({ book, label = '미리보기', onEdit }) {
  const [page, setPage] = useState(0);
  const [touchStart, setTouchStart] = useState(null);
  const entries = book.letters.flatMap(letter => letter.handwritingPages?.length ? letter.handwritingPages.map((file, index) => ({ ...letter, handwritingPages: [file], previewKey: letter.id + '-' + index, previewLabel: (letter.title || '편지') + ' · ' + (index + 1) + '쪽' })) : [{ ...letter, previewKey: letter.id, previewLabel: letter.title || '편지' }]);
  const letter = entries[page - 1];
  const isClassic = book.specVersion === 'classic-v1';
  const chapter = letter && !isClassic && book.chapterMode === '작성자별' ? (letter.author?.trim() || '작성자 미입력') : letter && !isClassic && book.chapterMode === '날짜별' ? (letter.date ? letter.date.slice(0, 4) + '년' : '날짜 미입력') : '';
  const previous = entries[page - 2];
  const previousChapter = previous && !isClassic && book.chapterMode === '작성자별' ? (previous.author?.trim() || '작성자 미입력') : previous && !isClassic && book.chapterMode === '날짜별' ? (previous.date ? previous.date.slice(0, 4) + '년' : '날짜 미입력') : ''; 
  return <div className="memory__reader" onTouchStart={event => { if (event.target.closest?.('audio,video,button,select,input,textarea')) { setTouchStart(null); return; } setTouchStart({x:event.touches[0].clientX,y:event.touches[0].clientY}); }} onTouchEnd={event => { if (!touchStart) return; const dx=event.changedTouches[0].clientX-touchStart.x; const dy=event.changedTouches[0].clientY-touchStart.y; if (Math.abs(dx)>55 && Math.abs(dx)>Math.abs(dy)) setPage(current => Math.max(0,Math.min(entries.length,current+(dx<0?1:-1)))); setTouchStart(null); }}><p className="memory__eyebrow">{label} · {page + 1} / {entries.length + 1}</p>{!letter ? (book.coverLayout ? <LetterCover book={book} /> : book.specVersion === 'classic-v1' ? <div className="memory__cover memory__cover--classic"><small className="memory__cover-mark">RE ARCHIVE</small>{book.cover && <img src={book.cover.data} alt="표지" />}<span className="memory__cover-title">{book.title}</span>{(book.subtitle ?? book.note) && <small className="memory__cover-subtitle">{book.subtitle ?? book.note}</small>}<small className="memory__cover-mark">THE LETTER COLLECTION</small></div> : <div className={`memory__cover memory__book-cover--${book.template}`}>{book.cover && <img src={book.cover.data} alt="표지" />}<span>{book.title}</span><small>{book.note || book.template}</small></div>) : <LetterPage letter={letter} book={book} isClassic={isClassic} chapter={chapter} previousChapter={previousChapter} bookFontSize={book.fontSize} />}{letter && onEdit && <button type="button" className="memory__secondary" onClick={() => onEdit(letter.id)}>이 항목 수정하기</button>}<details><summary>편지별 보기</summary><div className="letter-collection__strip"><button type="button" aria-pressed={page === 0} onClick={() => setPage(0)}><span>표지</span></button>{entries.map((item, index) => <button type="button" key={item.previewKey} aria-pressed={page === index + 1} onClick={() => setPage(index + 1)}><span>{index + 1}</span>{(item.qr || item.handwritingPages?.[0] || item.files?.[0]) && <img src={(item.qr || item.handwritingPages?.[0] || item.files?.[0]).data} alt="" />}<small>{item.previewLabel}</small></button>)}</div></details><label className="memory__field">페이지 바로가기<select value={page} onChange={event => setPage(Number(event.target.value))}><option value={0}>표지</option>{entries.map((item,index) => <option key={item.previewKey} value={index+1}>{index+1}. {item.previewLabel}</option>)}</select></label><div className="memory__row"><button className="memory__secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>이전</button><button className="memory__secondary" disabled={page === entries.length} onClick={() => setPage(page + 1)}>다음</button></div></div>;
}
export function DigitalBook() {
  const { id } = useParams();
  const {value:snapshot, loading, error} = useLocalRecord('re-local-book-' + id);
  const remote = /^[A-Za-z0-9_-]{43}$/.test(id || '');
  const [auth, setAuth] = useState({ ready: !supabase, userId: null });
  useEffect(() => {
    if (!supabase || !remote) return undefined;
    let active = true;
    let changed = false;
    supabase.auth.getSession().then(({ data }) => { if (active && !changed) setAuth({ ready: true, userId: data.session?.user?.id || null }); }).catch(() => { if (active && !changed) setAuth({ ready: true, userId: null }); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => { changed = true; if (active) setAuth({ ready: true, userId: session?.user?.id || null }); });
    return () => { active = false; subscription.unsubscribe(); };
  }, [remote]);
  const published = useQuery({ queryKey: [...publicationKeys.read('book', id), auth.userId], queryFn: () => fetchPublication('book', id), enabled: remote && Boolean(auth.userId), retry: false, gcTime: 0 });
  const book = remote ? published.data : snapshot?.book;
  return <main className="memory"><div className="memory__body"><p className="memory__eyebrow">RE · LETTER ARCHIVE</p><h1>디지털 서간집 감상</h1>{(remote ? !auth.ready || (auth.userId && published.isPending) : loading) ? <p role="status">불러오는 중…</p> : (remote ? !auth.userId || published.isError : error) || !book ? <p role="alert">서간집을 불러오지 못했어요. 발행한 계정으로 로그인했는지 확인해 주세요.</p> : <><p>{remote ? '이 계정으로 발행한 서간집입니다.' : '이 기기에 저장된 감상용 사본입니다.'}</p><Reader book={book} label={remote ? '발행본' : '이 기기의 감상용 사본'} /><PrintBook book={book} /></>}<Link className="memory__secondary" to="/make/letter-book">서간집 만들기로 돌아가기</Link></div></main>;
}
export default function LetterBook() {
  // 통합 책에서 새로 만들러 들어왔다면 내 서간집 초안(서버·이 기기)을 불러오지 않고, 책 전용 빈 초안으로 시작한다
  const [bookNew] = useState(() => { try { return sessionStorage.getItem('re-integrated-book-letter-mode') === '1'; } catch { return false; } });
  const storeKey = bookNew ? LETTER_BOOK_DRAFT_KEY : 're-letter-book-draft';
  const [auth, setAuth] = useState({ ready: !supabase, userId: null });
  useEffect(() => {
    if (!supabase) return undefined;
    let active = true;
    let changed = false;
    supabase.auth.getSession().then(({ data }) => { if (active && !changed) setAuth({ ready: true, userId: data.session?.user?.id || null }); }).catch(() => { if (active && !changed) setAuth({ ready: true, userId: null }); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => { changed = true; if (active) setAuth({ ready: true, userId: session?.user?.id || null }); });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);
  const draft = useQuery({
    queryKey: ['letter-book-server-draft', auth.userId], enabled: Boolean(auth.userId) && !bookNew, retry: false, gcTime: 0,
    queryFn: async () => {
      try {
        const result = await fetchMemoryBackup('letter-book');
        if (result?.version !== 1 || result.type !== 'letter-book' || !Array.isArray(result.draft?.book?.letters) || !result.draft?.letter) throw new Error('서버 초안 형식이 올바르지 않아요.');
        return result.draft;
      } catch (error) { if (error.status === 404 && error.code === 'BACKUP_NOT_FOUND') return null; throw error; }
    },
  });
  const localDraft = useQuery({
    queryKey: ['letter-book-local-draft', storeKey], enabled: auth.ready && (!auth.userId || bookNew), retry: false, gcTime: 0,
    queryFn: async () => (await readRecord(storeKey)) ?? null, // 저장된 초안이 없으면 undefined 가 아니라 null (react-query 는 undefined 를 오류로 본다)
  });
  if (!auth.ready || (auth.userId && !bookNew && draft.isPending) || ((!auth.userId || bookNew) && localDraft.isPending)) return <main className="memory"><div className="memory__body"><p role="status">서간집 초안을 불러오는 중이에요…</p></div></main>;
  if ((!auth.userId || bookNew) && localDraft.isError) return <main className="memory"><div className="memory__body"><h1>저장된 서간집을 불러오지 못했어요</h1><p role="alert">이 기기의 저장소를 확인하고 다시 시도해 주세요.</p><button className="memory__primary" onClick={() => localDraft.refetch()}>다시 불러오기</button></div></main>;
  if (!auth.userId || bookNew) return <LetterBookEditor key={bookNew ? 'book-new' : 'signed-out'} initialDraft={localDraft.data || null} signedIn={false} storeKey={storeKey} bookNew={bookNew} />;
  if (draft.isError) return <main className="memory"><div className="memory__body"><h1>서간집을 불러오지 못했어요</h1><p role="alert">{draft.error?.message || '서버 연결을 확인해 주세요.'}</p><button className="memory__primary" onClick={() => draft.refetch()}>다시 불러오기</button></div></main>;
  return <LetterBookEditor key={auth.userId} initialDraft={draft.data} signedIn />;
}
function LetterBookEditor({ initialDraft, signedIn, storeKey = 're-letter-book-draft', bookNew = false }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [book, setBook] = useState(() => initialDraft?.book ? { ...initialDraft.book, title: typeof initialDraft.book.title === 'string' && initialDraft.book.title.trim() ? initialDraft.book.title : initialBook.title, id: initialDraft.book.id || crypto.randomUUID(), specVersion: 'classic-v1' } : { ...initialBook, id: crypto.randomUUID() });
  const [screen, setScreen] = useState(null);
  const [history, setHistory] = useState(() => Array.isArray(initialDraft?.progress?.history) ? initialDraft.progress.history : []);
  const [collectionStage, setCollectionStage] = useState(() => initialDraft?.progress?.collectionStage || (initialDraft?.book?.letters?.length ? 'edit' : 'collect'));
  const [tutorial, setTutorial] = useState(() => initialDraft?.progress?.tutorial || 0);
  const [letter, setLetter] = useState(() => initialDraft?.letter || blankLetter());
  const [returnAfterSave, setReturnAfterSave] = useState(() => initialDraft?.progress?.returnAfterSave || 'draft');
  const [editId, setEditId] = useState(() => initialDraft?.progress?.editId || null);
  const [paperLetterId, setPaperLetterId] = useState(() => initialDraft?.progress?.paperLetterId || initialDraft?.book?.letters?.[0]?.id || '');
  // 통합 책에서 만들 때는 소개 없이 바로 편지 담기로 시작한다
  useEffect(() => { if (screen === null) setScreen(initialDraft?.progress?.screen || (searchParams.get('tutorial') === '1' ? 'tutorial' : bookNew ? (book.letters.length ? 'draft' : 'type') : book.letters.length ? 'draft' : 'tutorial')); }, [screen, book.letters.length, initialDraft, searchParams, bookNew]);
  const [error, setError] = useState('');
  const progress = { screen, history, collectionStage, tutorial, returnAfterSave, editId, paperLetterId };
  const saveQueue = useRef({ running: false, pending: null, timer: null, mounted: true, dirty: false, uploadedFiles: new Map(), observedBook: book, observedLetter: letter, observedProgress: progress });
  useEffect(() => {
    const queue = saveQueue.current;
    queue.mounted = true;
    return () => { queue.mounted = false; clearTimeout(queue.timer); if (queue.dirty) void queue.flush?.(); };
  }, []);
  useEffect(() => {
    const queue = saveQueue.current;
    const sameProgress = queue.observedProgress.screen === screen && queue.observedProgress.history === history && queue.observedProgress.collectionStage === collectionStage && queue.observedProgress.tutorial === tutorial && queue.observedProgress.returnAfterSave === returnAfterSave && queue.observedProgress.editId === editId && queue.observedProgress.paperLetterId === paperLetterId;
    if (queue.observedBook === book && queue.observedLetter === letter && sameProgress) return undefined;
    queue.observedBook = book;
    queue.observedLetter = letter;
    queue.observedProgress = progress;
    queue.pending = { book, letter, progress };
    queue.dirty = true;
    clearTimeout(queue.timer);
    const flush = async () => {
      if (queue.running) return queue.running;
      queue.running = (async () => {
        while (queue.pending) {
          const snapshot = queue.pending;
          queue.pending = null;
          try {
            if (signedIn) await saveMemoryBackup('letter-book', snapshot, undefined, queue.uploadedFiles);
            else await writeRecord(storeKey, snapshot);
          } catch (saveFailure) {
            if (!queue.pending) queue.pending = snapshot;
            return false;
          }
        }
        queue.dirty = false;
        return true;
      })();
      try { return await queue.running; } finally { queue.running = false; }
    };
    queue.flush = flush;
    queue.timer = setTimeout(flush, 1200);
    return () => clearTimeout(queue.timer);
  }, [book, letter, screen, history, collectionStage, tutorial, returnAfterSave, editId, paperLetterId, signedIn]);
  useEffect(() => {
    const warn = event => { if (saveQueue.current.dirty) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);
  const checkout = useStartCheckout();
  const cart = useAddToCart();
  const printOptions = { ...defaultPrintOptions, ...(book.printOptions || {}) };
  const updatePrint = patch => setBook(b => ({...b,printOptions:{...defaultPrintOptions,...b.printOptions,...patch}}));
  const bookTitle = typeof book.title === 'string' ? book.title.trim() : '';
  const canContinuePhysicalOrder = () => {
    if (!bookTitle || bookTitle.length > 40) { setError('서간집 제목을 1~40자로 정리해 주세요.'); return false; }
    if (!validPrintQuantity(printOptions.quantity)) { setError('실물 서간집은 2~10권으로 선택해 주세요.'); return false; }
    setError('');
    return true;
  };
  const addToCart = () => {
    if (!canContinuePhysicalOrder()) return;
    cart.add({ productType:'letterbook', title:bookTitle, deliveryType:deliveryTypeOf(book.format), cover:book.coverMaterial || 'hard', quantity:Number(printOptions.quantity) });
  };
  const startCheckout = () => {
    if (!canContinuePhysicalOrder()) return;
    checkout.start({ productType:'letterbook', title:bookTitle, deliveryType:deliveryTypeOf(book.format), cover:book.coverMaterial || 'hard', quantity:Number(printOptions.quantity) });
  };
  const [touch, setTouch] = useState(null);
  const [cropIndex, setCropIndex] = useState(null);
  useEffect(() => {
    if (screen === 'design' && !book.letters.some(item => item.id === paperLetterId)) setPaperLetterId(book.letters[0]?.id || '');
  }, [screen, book.letters, paperLetterId]);
  const draftGuard = useRef(null);
  const go = next => { setError(''); setHistory(h => [...h, screen]); setScreen(next); window.scrollTo(0, 0); };
  // 서간집을 다 만든 뒤 다른 것도 추가해 한 권으로: 초안을 저장해 두고 통합 책에서 이 편지들을 가져가게 한다
  const [returning, setReturning] = useState(false);
  const [addAsk, setAddAsk] = useState(false); // 통합 책에서 만들 때 미리보기에서 「완성 단계로 이동」을 누르면 「통합 책에 추가 / 추가하지 않고 저장」을 묻는다
  const fromIntegratedBook = (() => { try { return sessionStorage.getItem('re-integrated-book-letter-mode') === '1'; } catch { return false; } })();
  const continueToIntegratedBook = async () => {
    if (saveQueue.current.dirty) {
      clearTimeout(saveQueue.current.timer);
      const saved = await saveQueue.current.flush?.();
      if (!saved) { setError('초안을 저장하지 못했어요. 연결을 확인하고 다시 시도해 주세요.'); return; }
    }
    try { sessionStorage.setItem('re-integrated-book-letter-handoff', bookNew ? 'new' : '1'); sessionStorage.removeItem('re-integrated-book-letter-mode'); } catch { setError('책으로 넘기지 못했어요.'); return; }
    setReturning(true);
  };
  // 추가하지 않고 저장: 초안을 저장하고, 책에는 담지 않은 채 통합 책으로 돌아간다
  const saveWithoutAdding = async () => {
    if (saveQueue.current.dirty) {
      clearTimeout(saveQueue.current.timer);
      const saved = await saveQueue.current.flush?.();
      if (!saved) { setAddAsk(false); setError('초안을 저장하지 못했어요. 연결을 확인하고 다시 시도해 주세요.'); return; }
    }
    try { sessionStorage.removeItem('re-integrated-book-letter-mode'); } catch { /* 모드 해제는 선택 사항 */ }
    navigate('/make/book');
  };
  const exitEditor = async () => {
    if (saveQueue.current.dirty) {
      clearTimeout(saveQueue.current.timer);
      const saved = await saveQueue.current.flush?.();
      if (!saved) { setError('초안을 저장하지 못했어요. 연결을 확인하고 다시 시도해 주세요.'); return; }
    }
    navigate('/product/letter-book');
  };
  const back = () => {
    if (draftGuard.current && !draftGuard.current()) return;
    if (screen === 'type' || screen === 'draft') {
      if (collectionStage === 'extras') { setCollectionStage('edit'); setError(''); window.scrollTo(0, 0); return; }
      if (collectionStage === 'edit') { setCollectionStage('collect'); setError(''); window.scrollTo(0, 0); return; }
    }
    if (!history.length) {
      exitEditor(); return;
    }
    setScreen(history[history.length - 1]); setHistory(h => h.slice(0, -1)); setError(''); window.scrollTo(0, 0);
  };
  const update = patch => setLetter(l => ({ ...l, ...patch }));
  const finishTutorial = () => go(book.letters.length ? 'draft' : 'type');
  const upload = async e => { const input = e.target; const selected = Array.from(input.files); input.value = ''; try { const files = await Promise.all(selected.map(file => readFile(file))); setLetter(l => ({...l, files:[...l.files,...files]})); } catch { setError('파일을 읽지 못했어요. 다시 선택해 주세요.'); } };
  const addPhotos = async e => { const input=e.target; const selected=Array.from(input.files); input.value=''; try { const files=await Promise.all(selected.map(file => readFile(file))); setLetter(l => ({...l,relatedPhotos:[...(l.relatedPhotos || []),...files.map(f => ({...f,caption:''}))]})); } catch { setError('사진을 읽지 못했어요.'); } };
  const validate = () => {
    if (!letter.title.trim()) return setError('편지 제목을 입력해 주세요.');
    if (letter.method !== '실물 원본 수거' && !letter.text.trim() && !letter.files.length) return setError('편지 내용이나 이미지를 추가해 주세요.');
    go(letter.files.length && (letter.method === '사진' || letter.method === '캡처') ? 'processing' : 'review');
  };
  const saveLetter = () => {
    const next = { ...book, letters: book.letters.some(l => l.id === letter.id) ? book.letters.map(l => l.id === letter.id ? letter : l) : [...book.letters, letter] };
    setBook(next); setLetter(blankLetter()); setHistory([]); setScreen(returnAfterSave);
  };
  const addLetter = destination => { if (hasWorkingContent(letter) && !window.confirm('작성 중인 편지를 지우고 새 편지를 시작할까요?')) return; setReturnAfterSave(destination); setLetter(blankLetter()); go('type'); };
  const reorderImages = (index, direction) => { const target=index+direction; if (target < 0 || target >= letter.files.length) return; const files=[...letter.files]; const sides=letter.files.map((_,i) => letter.sides[i] || '앞면'); [files[index],files[target]]=[files[target],files[index]]; [sides[index],sides[target]]=[sides[target],sides[index]]; update({files,sides}); setCropIndex(null); };
  const reorder = (i, direction) => setBook(b => { const letters = [...b.letters]; const j = i + direction; if (j < 0 || j >= letters.length) return b; [letters[i], letters[j]] = [letters[j], letters[i]]; return { ...b, letters }; });
  const titles = { tutorial:'서간집 소개', type:'편지 모으기', form:'편지 등록', processing:'이미지 확인', review:'편지 내용 확인', draft:'서간집 초안', design:'서간집 꾸미기', preview:'서간집 미리보기', format:'완성해요', print:'완성해요', confirm:'완성해요' };
  const stage = ({type:0, form:1, processing:1, review:1, draft:2, design:3, preview:4, format:4, print:4, confirm:4})[screen];
  if (screen === null) return <main className="memory"><div className="memory__body"><p role="status">서간집을 준비하고 있어요…</p></div></main>;
  return <main className="memory memory--letter"><header className="memory__header"><button type="button" onClick={() => screen === 'tutorial' ? exitEditor() : back()} aria-label="뒤로 가기">‹</button><h1>{titles[screen]}</h1><span /></header><div className="memory__body"><p className="memory__muted" role="status">작업 내용과 마지막 단계가 {signedIn ? '계정에' : '이 기기에'} 자동 저장돼요.</p>{error && <p role="status" className="memory__error">{error}</p>}{stage !== undefined && !['type','draft','design','preview','format','print','confirm'].includes(screen) && <><div className="memory__stepper" aria-label={`제작 ${stage + 1}단계 / 5단계`}>{Array.from({length:5}, (_,i) => <span key={i} className={i <= stage ? 'is-done' : ''} />)}</div><p className="memory__step-label">{['편지 선택','편지 등록','편지 모으기','서간집 꾸미기','완성 확인'][stage]}</p></>}
  {screen === 'tutorial' && <div onTouchStart={e => setTouch(e.touches[0].clientX)} onTouchEnd={e => { if (touch === null) return; const dx = e.changedTouches[0].clientX - touch; if (dx < -50) setTutorial(i => Math.min(3,i+1)); if (dx > 50) setTutorial(i => Math.max(0,i-1)); setTouch(null); }}><div className="memory__tutorial-top"><div><div className="memory__tutorial-progress" aria-label={`${tutorial + 1} / 4`}>{tutorials.map((_, i) => <span key={i} className={i === tutorial ? 'is-active' : ''} />)}</div><p className="memory__eyebrow">{tutorial + 1} / 4</p></div><button type="button" className="memory__tutorial-skip" onClick={finishTutorial}>건너뛰기</button></div><LetterTutorialArt step={tutorial} /><h2>{tutorials[tutorial][0]}</h2><p>{tutorials[tutorial][1]}</p><div className="memory__row memory__tutorial-actions">{tutorial > 0 && <button type="button" className="memory__secondary" onClick={() => setTutorial(tutorial - 1)}>이전</button>}<button type="button" className="memory__primary" onClick={() => tutorial === 3 ? finishTutorial() : setTutorial(tutorial + 1)}>{tutorial === 3 ? '서간집 만들기' : '다음'}</button></div></div>}
  {screen === 'type' && <LetterCollection draftGuard={draftGuard} book={book} setBook={setBook} stage={collectionStage} setStage={setCollectionStage} onPreview={() => go('design')} signedIn={signedIn} />}
  {screen === 'form' && <><p className="memory__eyebrow">{letter.type} · 등록</p><Choices values={letter.type === '손편지' ? ['사진','실물 원본 수거'] : ['캡처','붙여넣기','직접 작성']} value={letter.method} set={v => update({ method:v, status:v === '실물 원본 수거' ? '수거 접수 예정' : '직접 입력' })} />{letter.method === '실물 원본 수거' ? <p>수거 신청 정보만 초안에 남습니다. 실제 수거 접수는 아직 연결되지 않았어요.</p> : (letter.method === '사진' || letter.method === '캡처') && <><Field label="이미지 선택 (여러 장 가능)"><input type="file" accept="image/*" multiple onChange={upload} /></Field>{letter.method === '사진' && <Field label="카메라로 촬영"><input type="file" accept="image/*" capture="environment" onChange={upload} /></Field>}{letter.files.map((file,i) => <div className="memory__card" key={i}><div className="memory__row"><img className="memory__thumb" src={file.data} alt={`선택한 이미지 ${i+1}`} /><span>{file.name}</span><button onClick={() => update({ files:letter.files.filter((_,n) => n !== i), sides:letter.sides.filter((_,n) => n !== i) })}>삭제</button></div><div className="memory__row"><button type="button" disabled={i === 0} onClick={() => reorderImages(i,-1)}>앞으로</button><button type="button" disabled={i === letter.files.length-1} onClick={() => reorderImages(i,1)}>뒤로</button></div><button type="button" className="memory__secondary" onClick={() => setCropIndex(i)}>영역·밝기 조절</button>{file.originalData && <button type="button" onClick={() => { const files=[...letter.files]; files[i]={...file,data:file.originalData,originalData:undefined}; update({files}); }}>원본으로 되돌리기</button>}{cropIndex === i && <ImageCrop file={file} onCancel={() => setCropIndex(null)} onApply={result => { const files=[...letter.files]; files[i]=result; update({files}); setCropIndex(null); }} />}<Field label="앞면·뒷면"><select value={letter.sides[i] || '앞면'} onChange={e => { const sides = [...letter.sides]; sides[i] = e.target.value; update({ sides }); }}><option>앞면</option><option>뒷면</option></select></Field></div>)}<p>직접 입력하거나 다음 단계에서 글자 인식을 요청할 수 있어요.</p></>}
  <Field label="제목 *"><input value={letter.title} onChange={e => update({title:e.target.value})} /></Field><Field label="작성자"><input value={letter.author} onChange={e => update({author:e.target.value})} /></Field><Field label="받는 사람"><input value={letter.recipient} onChange={e => update({recipient:e.target.value})} /></Field><Field label="작성 날짜"><input type="date" value={letter.date} onChange={e => update({date:e.target.value})} /></Field><Field label="편지 내용"><textarea value={letter.text} onChange={e => update({text:e.target.value})} placeholder="편지 내용을 입력하거나 붙여넣어 주세요" /></Field><LetterStoryEditor letter={letter} onChange={update} /><Field label="수록 방식"><select value={letter.inclusion} onChange={e => update({inclusion:e.target.value})}><option>원본 + 정리본</option><option>원본만</option><option>텍스트만</option></select></Field><p className="memory__muted">원본형·혼합형·텍스트형 중 선택한 수록 방식에 맞춰 배치해요.</p><Field label="관련 사진 추가"><input type="file" accept="image/*" multiple onChange={addPhotos} /></Field>{(letter.relatedPhotos || []).map((photo,i) => <div className="memory__card" key={i}><img className="memory__thumb" src={photo.data} alt={`관련 사진 ${i+1}`} /><Field label="사진 설명"><input value={photo.caption || ''} onChange={e => { const relatedPhotos=[...letter.relatedPhotos]; relatedPhotos[i]={...photo,caption:e.target.value}; update({relatedPhotos}); }} /></Field><button onClick={() => update({relatedPhotos:letter.relatedPhotos.filter((_,n) => n !== i)})}>사진 삭제</button></div>)}{error && <p role="alert" className="memory__error">{error}</p>}<button className="memory__primary" onClick={validate}>내용 확인</button></>}
  {screen === 'processing' && <><p className="memory__eyebrow">선택한 이미지 · {letter.files.length}장</p><h2>어떤 모습으로 담을까요?</h2><div className="memory__choices"><button type="button" className="memory__choice" aria-pressed={letter.inclusion === '원본만'} onClick={() => update({inclusion:'원본만'})}>사진 그대로 담기</button><button type="button" className="memory__choice" aria-pressed={letter.inclusion === '텍스트만'} onClick={() => update({inclusion:'텍스트만'})}>글자를 읽기 쉬운 글꼴로 담기</button></div><p>{letter.inclusion === '텍스트만' ? '사진에서 글자를 인식하거나 직접 입력할 수 있어요. 글자가 없는 사진은 사진 그대로 담기를 선택해 주세요.' : '편지나 그림 사진을 그대로 담아요. 글자가 없어도 괜찮아요. 이전 단계에서 영역과 밝기를 조절할 수 있어요.'}</p>{letter.inclusion === '원본 + 정리본' && <p>기존에 저장한 원본과 정리본을 함께 담는 설정이에요. 위에서 변경할 수 있어요.</p>}{letter.files.map((file,i) => <section className="memory__card" key={i}><h3>{i + 1}번째 이미지 · {letter.sides?.[i] || '앞면'}</h3><img className="memory__process-image" src={file.data} alt={`수록할 편지 이미지 ${i+1}`} />{file.originalData && <details><summary>선택 전 원본 보기</summary><img className="memory__process-image" src={file.originalData} alt={`편지 원본 이미지 ${i+1}`} /></details>}</section>)}{letter.inclusion !== '원본만' && <><OcrStatus files={letter.files} onApply={text => { if (letter.text.trim() && !window.confirm('직접 입력한 내용을 선택한 인식 결과로 바꿀까요?')) return; update({text}); }} /><Field label="수록할 글자 확인 및 수정"><textarea value={letter.text} onChange={e => update({text:e.target.value})} placeholder="인식 결과를 적용하거나 직접 입력해 주세요" /></Field></>}<button className="memory__secondary" onClick={back}>이미지 수정하기</button>{error && <p role="alert" className="memory__error">{error}</p>}<button className="memory__primary" onClick={() => { if (letter.inclusion === '텍스트만' && !letter.text.trim()) return setError('수록할 글자를 입력하거나 사진 그대로 담기를 선택해 주세요.'); go('review'); }}>내용 확인하기</button></>}
  {screen === 'review' && <><h2>{letter.title}</h2><p>{letter.type} · {letter.author || '작성자 미입력'} {letter.date && `· ${letter.date}`}</p><LetterStory label="편지 앞 이야기" text={letter.storyBefore} />{letter.inclusion !== '텍스트만' && letter.files.map((f,i) => <img key={i} className="memory__image" src={f.data} alt={`편지 ${i+1}쪽`} />)}{letter.inclusion !== '원본만' && <><p className="memory__story-label">편지 원문</p><p className="memory__pre">{letter.text || '입력된 내용이 없습니다.'}</p></>}{(letter.relatedPhotos || []).map((photo,i) => <figure className="memory__page-photo" key={i}><img className="memory__image" src={photo.data} alt={photo.caption || `관련 사진 ${i+1}`} />{photo.caption && <figcaption>{photo.caption}</figcaption>}</figure>)}<LetterStory label="편지 뒤 이야기" text={letter.storyAfter} /><p>받는 사람: {letter.recipient || '미입력'} · 수록 방식: {letter.inclusion}</p>{letter.method === '실물 원본 수거' && <p>수거 접수 예정 · 실제 접수 전</p>}<button className="memory__secondary" onClick={() => go('form')}>수정하기</button>{error && <p role="alert" className="memory__error">{error}</p>}<button className="memory__primary" onClick={saveLetter}>{book.letters.some(l => l.id === letter.id) ? '수정 완료' : '서간집에 담기'}</button></>}
  {screen === 'draft' && <LetterCollection draftGuard={draftGuard} book={book} setBook={setBook} stage={collectionStage} setStage={setCollectionStage} initialSelectedId={editId} onReturnPreview={history[history.length - 1] === 'preview' ? () => { setScreen('preview'); setHistory(h => h.slice(0, -1)); setError(''); window.scrollTo(0, 0); } : undefined} onPreview={() => go('design')} signedIn={signedIn} />}
  {screen === 'design' && <><LetterProgress step={2} /><div className="letter-design-intro"><p className="memory__eyebrow">03 / DESIGN</p><h2>우리의 이야기를<br />한 권으로 꾸며요</h2><p>편지지와 표지를 고르고 책의 첫인상을 완성해 보세요.</p></div><details open><summary>편지별 편지지 설정</summary><label className="memory__field">편지 선택<select value={paperLetterId} onChange={e => setPaperLetterId(e.target.value)}><option value="">편지 선택</option>{book.letters.map(item => <option key={item.id} value={item.id}>{item.title || '제목 없음'}</option>)}</select></label>{book.letters.find(item => item.id === paperLetterId) && <LetterPaperPicker book={book} letter={book.letters.find(item => item.id === paperLetterId)} setBook={setBook} />}</details><LetterPaperPicker book={book} setBook={setBook} all /><h3>표지 디자인</h3><LetterCoverEditor book={book} setBook={setBook} onError={setError} /><Field label="부제"><input value={book.subtitle ?? book.note ?? ''} onChange={e => setBook(b => ({...b,subtitle:e.target.value}))} /></Field><p className="memory__muted">부제는 표지 아래에 표시돼요. 표지 안에 글을 넣으려면 글상자를 사용해 주세요.</p><button className="memory__secondary" onClick={() => { setCollectionStage('collect'); go('draft'); }}>＋ 편지 추가하기</button><button className="memory__secondary" onClick={() => go('draft')}>편지 순서와 내용 수정</button><button className="memory__primary" onClick={() => go('preview')}>미리보기</button></>}
  {returning && <IntegratedReturnToast message="서간집을 책에 담았어요. 통합 책으로 돌아갑니다." onDone={() => navigate('/make/book')} />}
  {addAsk && !returning && <div className="integrated-book__dialog-backdrop" role="presentation"><div className="integrated-book__dialog" role="dialog" aria-modal="true" aria-labelledby="letter-add-title">
    <h2 id="letter-add-title">이 서간집을 통합 책에 추가할까요?</h2>
    <p>서간집은 이 기기에 저장돼요. 책에 담으면 서간집 챕터로 들어가요.</p>
    <div><button type="button" onClick={saveWithoutAdding}>추가하지 않고 저장하기</button><button type="button" className="is-primary" onClick={() => { setAddAsk(false); continueToIntegratedBook(); }}>통합 책에 추가</button></div>
  </div></div>}
  {screen === 'preview' && <><LetterProgress step={3} /><p className="memory__eyebrow">4 / 4 · 서간집 미리보기</p><h2>서간집을 넘겨 보세요</h2><p className="memory__muted">표지와 내용을 확인하고 원하는 항목을 수정할 수 있어요.</p><Reader book={{...book,specVersion:'classic-v1'}} onEdit={id => { setEditId(id); setCollectionStage('edit'); go('draft'); }} /><button className="memory__secondary" onClick={() => go('design')}>표지 편집</button><PrintBook book={book} /><button className="memory__primary" onClick={() => (fromIntegratedBook ? setAddAsk(true) : go('format'))}>완성 단계로 이동</button></>}
  {screen === 'format' && <><LetterProgress step={3} /><h2>어떤 형태로 완성할까요?</h2><p className="memory__muted">디지털 서간집은 발행해 가족과 공유하고, 실물 책은 주문할 수 있어요.</p><Choices values={['실물 서간집','디지털 서간집','실물 + 디지털 서간집']} value={book.format} set={format => setBook(b => ({...b,format}))} /><button className="memory__primary" onClick={() => go(book.format === '디지털 서간집' ? 'confirm' : 'print')}>{book.format === '디지털 서간집' ? '완성 정보 확인' : '실물 옵션 선택'}</button></>}
  {screen === 'print' && <><LetterProgress step={3} /><p className="memory__eyebrow">RE LETTER BOOK — CLASSIC</p><h2>실물 책 사양을 선택해요</h2><LetterCover book={book} /><h3>표지 재질</h3><Choices values={['하드커버', '소프트커버', '린넨']} value={({hard:'하드커버',soft:'소프트커버',cloth:'린넨'})[book.coverMaterial || 'hard']} set={value => setBook(b => ({...b,coverMaterial:({'하드커버':'hard','소프트커버':'soft','린넨':'cloth'})[value]}))} /><p className="memory__muted">선택한 재질의 제작 가능 여부와 가격은 주문 전 확인이 필요해요.</p><section className="memory__card"><h3>실물 서간집 사양</h3><dl className="memory__spec-list"><div><dt>기준 업체</dt><dd>{LETTER_BOOK_CLASSIC.vendor}</dd></div><div><dt>판형</dt><dd>A5 세로 · 148 × 210mm</dd></div><div><dt>제본</dt><dd>좌철 무선제본</dd></div><div><dt>인쇄</dt><dd>양면 컬러 · 32쪽 목표</dd></div><div><dt>표지</dt><dd>선택한 재질 · 제작 가능 여부 확인 필요</dd></div><div><dt>내지</dt><dd>백색 모조지 100g 후보</dd></div></dl><p>용지 조합과 32쪽 제작 가능 여부는 주문 전 확인이 필요해요.</p></section><Field label="주문 수량 (2~10권)"><input type="number" min="2" max="10" step="1" value={printOptions.quantity} onChange={e => updatePrint({quantity:e.target.value})} /></Field><p>수량은 2~10권으로 선택해 주세요. 아래에서 주문서를 만들거나 장바구니에 담아 주문을 이어갈 수 있어요.</p>{error && <p className="memory__error" role="alert">{error}</p>}<button className="memory__primary" onClick={() => { const n = Number(printOptions.quantity); if (!validPrintQuantity(n)) return setError('실물 서간집은 2~10권으로 선택해 주세요.'); updatePrint({quantity:n}); go('confirm'); }}>완성 정보 확인</button></>}
  {screen === 'confirm' && <><LetterProgress step={3} /><h2>완성 정보를 확인해 주세요</h2><div className="memory__card"><p>제목: {book.title}</p><p>편지: {book.letters.length}통</p><p>표지 재질: {({hard:'하드커버',soft:'소프트커버',cloth:'린넨'})[book.coverMaterial || 'hard']}</p><LetterCover book={book} /><p>제작 형태: {book.format}</p>{book.format !== '디지털 서간집' && <><p>책 크기: A5 세로 · 148 × 210mm</p><p>제본: 좌철 무선제본 · 32쪽 목표</p><p>표지·내지: 후보 용지 확인 필요</p><p>수량: {printOptions.quantity}개</p></>}<p>가격 및 제작 기간: 확인 중</p></div><p>실제 용지 조합과 32쪽 제작 가능 여부는 확인이 필요해요.</p>{error && <p role="status">{error}</p>}{book.format.includes('디지털') && <><p>발행하면 디지털 서간집 감상 주소가 만들어져요.</p><PublishButton kind="book" snapshot={book} /></>}{book.format !== '디지털 서간집' && <button className="memory__secondary" disabled={cart.pending} onClick={addToCart}>{cart.pending ? '담는 중…' : '장바구니 담기'}</button>}{cart.error && <p role="alert">{cart.error}</p>}{book.letters.length > 0 && <button type="button" className={fromIntegratedBook ? 'memory__primary' : 'memory__secondary'} onClick={continueToIntegratedBook}>{fromIntegratedBook ? '통합 책에 담기' : '다른 것도 추가해 한 권으로 만들기'}</button>}{book.format !== '디지털 서간집' && <><button className="memory__primary" disabled={checkout.pending} onClick={startCheckout}>{checkout.pending ? '주문서를 준비하고 있어요…' : '주문서 만들기'}</button>{checkout.error && <p role="alert">{checkout.error}</p>}</>}</>}
  </div></main>;
}
