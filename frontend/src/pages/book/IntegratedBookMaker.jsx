import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import { useAddToCart } from '../cart/useAddToCart.js';
import { albumDraft, getSelectedPhotos } from '../album/albumDraft.js';
import { useAlbumSession } from '../album/albumSession.js';
import { createAlbumPages } from '../album/albumLayout.js';
import { fetchAlbum, fetchAlbums } from '../../api/photo.api.js';
import { getRestoredUrl } from '../album/albumRestored.js';
import { ALBUM_EDIT_KEY, ALBUM_HANDOFF_KEY, ALBUM_MODE_KEY } from './IntegratedBookAlbumReturn.jsx';
import { deleteRecord, readRecord, writeRecord } from '../memories/localStore.js';
import { SpreadView } from '../recipe/BookSpread.jsx';
import IntegratedTocEditor from './IntegratedTocEditor.jsx';
import { fitBookPayload } from './integratedImages.js';
import '../memories/letterPaper.css';
import { LetterPaperContext, RecipeSnapshotContext } from './recipeSnapshotContext.js';
import LetterCollection from '../memories/LetterCollection.jsx';
import { CHAPTERS, QRS as RECIPE_QRS } from '../recipe/mock.js';
import { albumQrUrl } from '../album/AlbumQrCode.jsx';
import { publishMemory } from '../../api/memoryPublication.api.js';
import { PageEditorNavigator } from '../album/AlbumEditorControls.jsx';
import AlbumCoverEditor from '../album/AlbumCoverEditor.jsx';
import { CoverSurface } from '../album/AlbumCover.jsx';
import { defaultCoverCrop, sanitizeCoverField } from '../album/albumCover.js';
import { RECIPE_EXAMPLES } from '../recipe/recipeExamples.js';
import { CHAPTER_LABEL, buildToc, buildTocPages, estimateIntegratedBook, moveContentGroup, organizeByChapter, paginateContentItem, seedTocLines } from './integratedBook.js';
import IntegratedBookPageEditor, { PageCanvasView } from './IntegratedBookPageEditor.jsx';
import { NEW_RECIPE_SCOPE, LETTER_BOOK_DRAFT_KEY, LETTER_EDIT_KEY, LETTER_HANDOFF_KEY, LETTER_MODE_KEY } from './integratedRecipe.js';
import { recipeHandoffItems } from '../recipe/toIntegratedBook.js';
import { loadDraft as loadRecipeDraft } from '../recipe/persist.js';
import { BOOK_STEP_KEY, RECIPE_EDIT_KEY, RECIPE_SNAPSHOT_KEY, applyRecipeSnapshot, buildRecipeSeed, recipeKeysOf } from './integratedRecipe.js';
import './IntegratedBookMaker.css';

const KEY = 're-integrated-book-draft-v1';
const DEFAULT = { title: '', size: 'square_210', paper: 'matte', cover: 'hard', coverImage: '', coverColor: '#eee2d3', items: [], pages: [], withKeyring: false, recipeSnapshot: null, letterPaper: null };
const EMPTY_LETTER_BOOK = { specVersion: 'classic-v1', title: '', letters: [] };
const id = () => crypto.randomUUID();
const makeItem = (type, data = {}) => ({ id: id(), type, title: data.title || ({ photo: '사진', recipe: '새 레시피', letter: '새 편지' }[type]), ...data });
function NativeContent({ item }) {
  const content = item?.content;
  if (!content) return null;
  if (item.type === 'recipe') {
    const ingredients = (content.ingredients || []).map((value) => Array.isArray(value) ? { name: value[0], amount: value[1] } : value);
    const steps = (content.steps || []).map((value) => typeof value === 'string' ? value : value?.t || value?.text || '').filter(Boolean);
    return <div className="integrated-book__native integrated-book__native--recipe"><p className="integrated-book__native-meta">{content.meta || ''}{content.servings ? ` · ${content.servings}` : ''}</p>{ingredients.length > 0 && <section><strong>재료</strong><ul>{ingredients.map((value, index) => <li key={index}>{value.name} {value.amount}</li>)}</ul></section>}{steps.length > 0 && <section><strong>조리 과정</strong><ol>{steps.map((step, index) => <li key={index}>{step}</li>)}</ol></section>}</div>;
  }
  if (item.type === 'letter') return <div className="integrated-book__native integrated-book__native--letter"><p className="integrated-book__native-meta">{[content.type, content.author, content.date, content.recipient && `받는 사람 ${content.recipient}`].filter(Boolean).join(' · ')}</p>{content.storyBefore && <p className="integrated-book__native-story">{content.storyBefore}</p>}{content.text && <p className="integrated-book__native-letter-text">{content.text}</p>}{content.storyAfter && <p className="integrated-book__native-story">{content.storyAfter}</p>}</div>;
  return null;
}
function TocArtwork({ rows, part }) {
  return <article className="integrated-book__art integrated-book__art--toc"><header><span>CONTENTS</span><h4>{part > 1 ? '목차 (계속)' : '목차'}</h4></header>
    <ol>{rows.map((row, index) => <li key={index} className={row.kind === 'sub' ? 'is-sub' : ''}><div className={row.kind === 'sub' ? 'integrated-book__toc-sub' : 'integrated-book__toc-chapter'}><strong>{row.title}</strong>{row.label && <><i aria-hidden="true" /><span>{row.label}쪽</span></>}</div></li>)}</ol></article>;
}
// 레시피북 편집기에서 만든 쪽 (펼침면의 왼쪽 · 오른쪽 한 쪽)
function RecipeSpreadArtwork({ page }) {
  const snapshot = useContext(RecipeSnapshotContext);
  const { key, spread, side } = page.content || {};
  const data = snapshot?.recipes?.[key];
  if (!spread || !data || !snapshot?.book) return <div className="integrated-book__art"><strong>{page.title}</strong><p>레시피 쪽을 불러오지 못했어요. 레시피 챕터 편집을 다시 열어 주세요.</p></div>;
  return <div className="integrated-book__art integrated-book__art--recipespread"><SpreadView spread={spread} data={data} book={snapshot.book} side={side} /></div>;
}
const letterPaperOf = (own, fallback) => (['white', 'cream', 'lined', 'border'].includes(own) ? own : ['white', 'cream', 'lined', 'border'].includes(fallback) ? fallback : 'white');
function BookPageArtwork({ page }) {
  const snapshotPaper = useContext(LetterPaperContext);
  const content = page.content || {};
  if (page.type === 'toc') return <TocArtwork rows={content.rows || []} part={content.part} />;
  if (page.type === 'recipespread') return <RecipeSpreadArtwork page={page} />;
  if (page.type === 'photo') return <div className="integrated-book__art integrated-book__art--photo"><img src={page.image} alt="책 사진" /></div>;
  if (page.type === 'letter') return <article className={`integrated-book__art integrated-book__art--letter letter-paper--${letterPaperOf(content.paper, snapshotPaper)}`}><header><span>{content.type || '편지'}</span><h4>{page.title || content.title || '편지'}</h4><p>{[content.date, content.author, content.recipient && `받는 사람 · ${content.recipient}`].filter(Boolean).join('  ·  ')}</p></header>{content.storyBefore && <p className="integrated-book__letter-story">{content.storyBefore}</p>}{content.text && <p className="integrated-book__letter-copy">{content.text}</p>}{content.storyAfter && <p className="integrated-book__letter-story">{content.storyAfter}</p>}{page.image && <img className="integrated-book__letter-image" src={page.image} alt="편지에 첨부된 사진" />}</article>;
  if (page.type === 'recipe') {
    const ingredients = (content.ingredients || []).map((value) => Array.isArray(value) ? { name: value[0], amount: value[1] } : value);
    const steps = (content.steps || []).map((value) => typeof value === 'string' ? value : value?.t || value?.text || '').filter(Boolean);
    return <article className="integrated-book__art integrated-book__art--recipe"><header><span>{content.continued ? '이어서' : '우리 집 레시피'}</span><h4>{page.title}</h4>{!content.continued && <p>{[content.author, content.meta, content.servings].filter(Boolean).join('  ·  ')}</p>}</header>{ingredients.length > 0 && <section><h5>재료</h5><ul>{ingredients.map((value, index) => <li key={index}><span>{value.name}</span><b>{value.amount}</b></li>)}</ul></section>}{steps.length > 0 && <section><h5>만드는 법</h5><ol>{steps.map((step, index) => <li key={index}><span>{(content.stepStart || 0) + index + 1}</span><p>{step}</p></li>)}</ol></section>}</article>;
  }
  return <div className="integrated-book__art"><strong>{page.title}</strong><p>{page.body}</p></div>;
}
const PAGE_RATIO = { square_210: 1, a5: 148 / 210, b5: 182 / 257 };
const PAPER_LABEL = { matte: '무광', gloss: '유광', cream: '크림' };
const QR_KIND_LABEL = { voice: '목소리', video: '영상', photo: '사진' };
// 사진첩 · 레시피북에서 이미 만들어 둔 QR. 사진첩 QR 은 서버에 올라간 파일(serverId)이 있어야 주소가 생긴다.
function savedQrs() {
  const list = [];
  try {
    const album = albumDraft.snapshot();
    const photoName = (photoId) => album.photoInfo?.[photoId]?.title || album.photos?.find((photo) => photo.id === photoId)?.name || '사진';
    Object.entries(album.qrLinks || {}).forEach(([photoId, recordingId]) => {
      const recording = album.recordings?.find((item) => item.id === recordingId);
      if (recording?.serverId) list.push({ id: `album-voice:${photoId}`, kind: 'voice', source: '사진첩', title: `${photoName(photoId)} 목소리`, url: albumQrUrl(recording.serverId) });
    });
    Object.entries(album.videoQrVideos || {}).forEach(([photoId, video]) => {
      if (video?.serverId) list.push({ id: `album-video:${photoId}`, kind: 'video', source: '사진첩', title: `${photoName(photoId)} 영상`, url: albumQrUrl(video.serverId) });
    });
  } catch { /* 사진첩 초안이 없으면 레시피 QR 만 보여 준다 */ }
  RECIPE_QRS.forEach((qr) => list.push({ id: `recipe:${qr.id}`, kind: qr.kind, source: '레시피북', title: qr.title, url: `${window.location.origin}/recipe/qr/play/${qr.id}` }));
  return list;
}
function PageQr({ element }) {
  return <figure className="integrated-book__page-qr"><img src={element.image} alt="페이지 QR 코드" /><figcaption>{element.title ? <><b>{element.title}</b><span>{QR_KIND_LABEL[element.kind] || 'QR'} 보기 · 휴대폰 카메라로 찍어 주세요</span></> : <span>휴대폰 카메라로 찍어 주세요</span>}</figcaption></figure>;
}
function PageSheet({ page, ratio, mini = false }) {
  const elements = page.elements || [];
  const qrs = elements.filter((element) => element.type === 'qr');
  return <div className={`integrated-book__preview integrated-book__preview--${page.type}${mini ? ' is-mini' : ''}`} style={{ aspectRatio: ratio }}>
    {page.type === 'photo' || page.type === 'albumpage' ? <PageCanvasView page={page} ratio={ratio} /> : <BookPageArtwork page={page} />}
    {page.type !== 'photo' && page.type !== 'albumpage' && (page.texts || []).length > 0 && <div className="integrated-book__overlay"><PageCanvasView page={page} ratio={ratio} /></div>}
    {elements.filter((element) => element.type !== 'qr').map((element) => <p className="integrated-book__preview-note" key={element.id}>{element.text || '텍스트 상자'}</p>)}
    {qrs.length > 0 && <div className="integrated-book__page-qrs">{qrs.map((element) => <PageQr key={element.id} element={element} />)}</div>}
  </div>;
}
// 사진첩 '페이지 꾸미기' 미리보기와 같은 구성: 책 틀 · 쪽 넘기기 · 전체 페이지 보기 · 이 페이지에 QR 넣기
function BookPreview({ chapter, setChapter, movePageIn, deletePage, setDraft, pages, index, setIndex, draft, changePage, setNotice, editPage, history }) {
  // 레시피 챕터는 레시피북 페이지 편집기로 고친다. 내 레시피북 초안과 섞이지 않게 따로 저장된다.
  const navigate = useNavigate();
  const recipeKeys = recipeKeysOf(draft.items || []);
  // 레시피 챕터는 레시피북 페이지 편집기로 고친다. 내 레시피북 초안과 섞이지 않게 따로 저장된다.
  const editRecipeChapter = () => {
    try { sessionStorage.setItem(RECIPE_EDIT_KEY, JSON.stringify({ initial: buildRecipeSeed(draft.items || [], draft) })); } catch { setNotice('레시피 편집을 열지 못했어요.'); return; }
    navigate('/recipe/book/preview', { state: { idx: 1 } });
  };
  // 사진첩 챕터는 사진첩 편집기로 고친다. 지금 보는 쪽의 사진첩을 기억해 두었다가, 돌아오면 그 사진첩을 편집한 내용으로 바꾼다.
  const openAlbumEditor = () => {
    const snapshot = albumDraft.snapshot();
    const hasDesign = (snapshot.albumDesign?.pages || []).some((entry) => (entry.slots || []).some((slot) => slot?.photoId));
    if (!hasDesign) { setNotice('이 기기에 편집할 사진첩 초안이 없어요. 사진첩을 새로 만들어 책에 담아 주세요.'); return; }
    try { sessionStorage.setItem(ALBUM_EDIT_KEY, pages[Math.min(index, pages.length - 1)]?.itemId || '1'); } catch { setNotice('사진첩 편집을 열지 못했어요.'); return; }
    navigate('/album/design/preview');
  };
  // 서간집 챕터는 서간집 편집기로 고친다. 책에 담긴 편지를 책 전용 초안으로 넘기고, 돌아오면 편지를 편집한 내용으로 바꾼다.
  const openLetterEditor = async () => {
    const letters = (draft.items || []).filter((item) => item.type === 'letter').map((item) => ({
      ...(item.content || {}), id: item.sourceId || item.id, title: item.title || '', text: item.body || '',
      files: [item.image, ...(item.attachments || [])].filter(Boolean).map((data, order) => ({ name: `편지 이미지 ${order + 1}`, type: 'image/jpeg', data })),
      sides: [], relatedPhotos: [], paper: item.content?.paper,
    }));
    try {
      await writeRecord(LETTER_BOOK_DRAFT_KEY, { book: { title: draft.title || '서간집', letters, letterPaper: draft.letterPaper }, progress: { screen: 'draft', collectionStage: 'edit', history: [] } });
      sessionStorage.setItem(LETTER_MODE_KEY, '1'); sessionStorage.setItem(LETTER_EDIT_KEY, '1');
    } catch { setNotice('서간집 편집을 열지 못했어요.'); return; }
    navigate('/make/letter-book');
  };
  // 챕터를 먼저 고르고, 그 챕터 안에서만 쪽을 넘기며 고친다. 목차는 쪽 수에 넣지 않는다.
  const tocEntries = pages[0]?.type === 'toc' ? (pages[0].content?.entries || []) : [];
  const tocCount = pages.filter((entry) => entry.type === 'toc').length;
  const ranges = [{ key: '목차', label: '목차', start: 0, end: Math.max(0, tocCount - 1) }, ...tocEntries.map((entry, i) => ({ key: entry.chapter, label: entry.chapter, // 목차의 챕터 값은 이미 「사진첩」 「서간집」 「레시피」 같은 이름이다
 start: tocCount + entry.page - 1, end: (tocEntries[i + 1] ? tocCount + tocEntries[i + 1].page - 1 : pages.length) - 1 }))];
  const active = tocEntries.length > 0 ? (ranges.find((range) => range.key === chapter) || (tocEntries.length === 1 ? ranges[1] : null)) : null;
  const lo = active ? active.start : 0;
  const last = active ? Math.min(active.end, pages.length - 1) : pages.length - 1;
  useEffect(() => { if (active && (index < lo || index > last)) setIndex(lo); }, [active?.key, lo, last, index]); // eslint-disable-line react-hooks/exhaustive-deps
  const pickChapter = (range) => { setChapter(range.key); setIndex(range.start); setEditing(false); setShowAll(false); setSelectedText(null); };
  const [showAll, setShowAll] = useState(false);
  const [view, setView] = useState('single'); // 'single' 한 화면 · 'spread' 두 페이지
  const [editing, setEditing] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(0);
  const [selectedText, setSelectedText] = useState(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [fileQrs, setFileQrs] = useState([]); // 이번에 파일로 만든 QR (다른 쪽에도 다시 넣을 수 있게 목록에 남긴다)
  const [uploading, setUploading] = useState('');
  const saved = useMemo(() => (qrOpen ? savedQrs() : []), [qrOpen]);
  const qrs = [...fileQrs, ...saved];
  const ratio = PAGE_RATIO[draft.size] ?? 1;
  const page = pages[index] || pages[0];
  const left = lo + ((index - lo) - ((index - lo) % 2)); // 두 페이지로 볼 때 왼쪽 쪽 (챕터의 첫 쪽부터 짝을 지어 본다)
  const pageLabel = (i) => (pages[i]?.type === 'toc' ? '목차' : `${i - tocCount + 1}쪽`); // 목차는 쪽 수에 넣지 않는다
  if (!page) return <section className="integrated-book__card"><h3>전체 미리보기</h3><p>콘텐츠를 추가하면 미리보기가 여기에 표시돼요.</p></section>;
  if (tocEntries.length > 1 && !active) {
    return <section className="integrated-book__card integrated-book__preview-card">
      <div className="integrated-book__section-head"><h3>편집할 챕터를 골라 주세요</h3><span className="integrated-book__page-count">전체 {pages.length - tocCount}쪽</span></div>
      <p className="integrated-book__chapter-lead">고칠 챕터를 하나 골라 주세요. 챕터마다 만들 때 쓴 편집 방식 그대로 고칠 수 있어요.</p>
      <div className="integrated-book__chapter-list">{ranges.filter((range) => range.key !== '목차').map((range, order) => <button type="button" key={range.key} onClick={() => pickChapter(range)}>
        <span className="integrated-book__chapter-no" aria-hidden="true">{order + 1}</span>
        <span className="integrated-book__chapter-text"><strong>{range.label}</strong><small>{range.end - range.start + 1}쪽 · {({ 사진첩: '사진 칸 · 글상자 편집', 서간집: '편지지 고르기', 레시피: '레시피북 편집기' })[range.label] || '페이지 편집'}</small></span>
        <span className="integrated-book__chapter-go" aria-hidden="true">›</span>
      </button>)}</div>
      <p className="integrated-book__chapter-toc">책 맨 앞에 목차가 들어가요. 쪽 수와 가격에는 넣지 않아요. <button type="button" onClick={() => pickChapter(ranges[0])}>목차 보기</button></p>
    </section>;
  }
  const placed = (qr) => (page.elements || []).find((element) => element.type === 'qr' && element.qrId === qr.id);
  const toggleQr = async (qr) => {
    const existing = placed(qr);
    if (existing) { changePage(page.id, { elements: page.elements.filter((element) => element !== existing) }); return; }
    if ((page.elements || []).filter((element) => element.type === 'qr').length >= 3) { setNotice('한 페이지에는 QR을 3개까지 넣을 수 있어요.'); return; }
    try {
      const image = await QRCode.toDataURL(qr.url, { margin: 1, width: 480, color: { dark: '#3b2f27', light: '#ffffff' } });
      changePage(page.id, { elements: [...(page.elements || []), { id: id(), type: 'qr', qrId: qr.id, kind: qr.kind, title: qr.title, url: qr.url, image }] });
      setNotice(`${pageLabel(index)}에 '${qr.title}' QR을 넣었어요.`);
    } catch { setNotice('QR을 만들지 못했어요.'); }
  };
  // 사진·영상 파일을 올려 공개 재생 주소를 만들고, 그 주소로 QR 을 만들어 지금 쪽에 넣는다.
  const makeFileQr = async (file) => {
    if (!file) return;
    const kind = file.type.startsWith('image/') ? 'photo' : file.type.startsWith('video/') ? 'video' : '';
    if (!kind) { setNotice('사진 또는 동영상 파일을 선택해 주세요.'); return; }
    if (file.size > 50 * 1024 * 1024) { setNotice('파일 하나는 50MB 이하여야 해요.'); return; }
    if (!window.confirm('QR을 찍는 사람은 누구나 이 파일을 볼 수 있어요. QR을 만들까요?')) return;
    const title = file.name.replace(/\.[^.]+$/, '') || (kind === 'photo' ? '사진' : '영상');
    try {
      setUploading('파일을 준비하고 있어요…');
      const data = kind === 'photo' ? await optimizedImage(file) : await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(file); });
      const { token } = await publishMemory('qr', { type: kind === 'photo' ? '사진' : '동영상', title, file: { name: file.name, data } }, setUploading);
      const qr = { id: `file:${token}`, kind, source: kind === 'photo' ? '내 사진' : '내 영상', title, url: `${window.location.origin}/book-qr/${token}` };
      setFileQrs((list) => [qr, ...list]);
      await toggleQr(qr);
    } catch (error) {
      setNotice(error?.status === 401 || /로그인|auth/i.test(error?.message || '') ? '파일로 QR을 만들려면 로그인해 주세요.' : error?.message || 'QR을 만들지 못했어요. 잠시 후 다시 시도해 주세요.');
    } finally { setUploading(''); }
  };
  return <section className="integrated-book__card integrated-book__preview-card">
    <div className="integrated-book__section-head"><h3>전체 미리보기</h3><span className="integrated-book__page-count">{pageLabel(index)} · 전체 {pages.length - tocCount}쪽</span></div>
    {active && tocEntries.length > 1 && <div className="integrated-book__chapter-bar"><b>{active.key === '목차' ? '목차 (쪽 수에 들어가지 않아요)' : `${active.label} 챕터`}</b><button type="button" onClick={() => { setChapter(null); setEditing(false); }}>챕터 다시 고르기</button></div>}
    <p>페이지를 넘겨 보며 필요한 곳을 고쳐 주세요. QR을 넣으면 책에 인쇄될 모습 그대로 보여요.</p>
    <div className="integrated-book__view-toggle" role="group" aria-label="보기 방식"><button type="button" aria-pressed={view === 'single'} onClick={() => setView('single')}>한 화면으로 보기</button><button type="button" aria-pressed={view === 'spread'} onClick={() => { setView('spread'); setEditing(false); }}>두 페이지로 보기</button></div>
    {view === 'spread'
      ? <div className="album-editor__book integrated-book__frame integrated-book__frame--spread">
          <div className="integrated-book__spread">{[left, left + 1].map((i) => (i <= last && pages[i] ? <button type="button" key={pages[i].id} className={i === index ? 'is-current' : ''} onClick={() => { setIndex(i); setView('single'); }} aria-label={`${pageLabel(i)} 한 화면으로 보기`}><PageSheet page={pages[i]} ratio={ratio} /></button> : <span key={`blank-${i}`} className="integrated-book__spread-blank" style={{ aspectRatio: ratio }} />))}</div>
          <p className="album-editor__paper-label">{pageLabel(left)}{left + 1 <= last && pages[left + 1] ? `–${pageLabel(left + 1)}` : ''} · 내지 {PAPER_LABEL[draft.paper] || draft.paper}</p>
        </div>
      : <div className="album-editor__book integrated-book__frame">
          {editing && page.type !== 'toc'
            ? <IntegratedBookPageEditor underlay={page.type === 'photo' || page.type === 'albumpage' ? null : <BookPageArtwork page={page} />} page={page} ratio={ratio} makeId={id} history={history} selectedSlot={selectedSlot} setSelectedSlot={setSelectedSlot} selectedText={selectedText} setSelectedText={setSelectedText}
                onChange={(patch, key) => editPage(page.id, patch, key)} />
            : <PageSheet page={page} ratio={ratio} />}
          <p className="album-editor__paper-label">{pageLabel(index)} · 내지 {PAPER_LABEL[draft.paper] || draft.paper}</p>
        </div>}
    <PageEditorNavigator label={view === 'spread' ? `${left - lo + 1}${left + 1 <= last ? `–${left - lo + 2}` : ''} / ${last - lo + 1}페이지` : `${index - lo + 1} / ${last - lo + 1}페이지`} hasPrevious={view === 'spread' ? left > lo : index > lo} hasNext={view === 'spread' ? left + 2 <= last : index < last}
      onPrevious={() => { setIndex(view === 'spread' ? left - 2 : index - 1); setSelectedText(null); }} onNext={() => { setIndex(view === 'spread' ? left + 2 : index + 1); setSelectedText(null); }} />
    <div className="integrated-book__preview-actions">
      <button type="button" aria-pressed={qrOpen} disabled={page.type === 'toc'} onClick={() => setQrOpen((open) => !open)}>이 페이지에 QR 넣기</button>
      <button type="button" aria-pressed={showAll} onClick={() => setShowAll((open) => !open)}>전체 페이지 보기</button>
      <button type="button" aria-pressed={editing} disabled={page.type === 'toc'} onClick={() => { setView('single'); setEditing((open) => !open); setSelectedText(null); }}>{editing ? '편집 닫기' : '이 페이지 편집'}</button>
      {active && active.key !== '목차' && <>
        <button type="button" disabled={index <= lo} onClick={() => movePageIn(page.id, -1, () => setIndex(index - 1))}>이 쪽 앞으로</button>
        <button type="button" disabled={index >= last} onClick={() => movePageIn(page.id, 1, () => setIndex(index + 1))}>이 쪽 뒤로</button>
        <button type="button" onClick={() => { deletePage(page.id); setEditing(false); }}>이 쪽 삭제</button>
      </>}
      {(!active || active.label === '레시피') && recipeKeys.length > 0 && <button type="button" onClick={editRecipeChapter}>레시피 챕터 편집 (레시피북 편집기)</button>}
      {(!active || active.label === '서간집') && draft.items?.some((item) => item.type === 'letter') && <button type="button" onClick={openLetterEditor}>서간집 챕터 편집 (서간집 편집기)</button>}
      {active?.label === '사진첩' && <button type="button" onClick={openAlbumEditor}>사진첩 챕터 편집 (사진첩 편집기)</button>}
    </div>
    {qrOpen && <div className="integrated-book__qr-picker">
      <strong>만들어 둔 QR</strong>
      <p>사진첩 · 레시피북에서 만든 목소리 · 영상 QR이에요. 누르면 지금 보는 {pageLabel(index)}에 들어가고, 한 번 더 누르면 빠져요.</p>
      <label className={`integrated-book__qr-file${uploading ? ' is-busy' : ''}`}><input type="file" accept="image/*,video/*" disabled={Boolean(uploading)} onChange={(event) => { makeFileQr(event.target.files?.[0]); event.target.value = ''; }} /><b>{uploading || '＋ 사진 · 영상 파일로 QR 만들기'}</b><small>파일을 올리면 찍었을 때 그 사진·영상이 열리는 QR이 {pageLabel(index)}에 들어가요.</small></label>
      {qrs.length ? <ul>{qrs.map((qr) => { const on = Boolean(placed(qr)); return <li key={qr.id}><button type="button" aria-pressed={on} onClick={() => toggleQr(qr)}><span className={`integrated-book__qr-source is-${qr.source === '사진첩' ? 'album' : qr.source === '레시피북' ? 'recipe' : 'file'}`}>{qr.source}</span><span className="integrated-book__qr-title">{qr.title}<small>{QR_KIND_LABEL[qr.kind] || 'QR'}</small></span><em>{on ? '넣음 ✓' : '넣기'}</em></button></li>; })}</ul> : <p>아직 만들어 둔 QR이 없어요.</p>}
    </div>}
    {showAll && <div className="album-editor__all-pages integrated-book__all-pages">{pages.map((item, i) => i < lo || i > last ? null : <button key={item.id} type="button" className={`album-editor__page-tile${i === index ? ' is-current' : ''}`} onClick={() => { setIndex(i); setShowAll(false); }}><span className="integrated-book__mini" style={{ aspectRatio: ratio }}><PageSheet page={item} ratio={ratio} mini /></span><strong>{pageLabel(i)}</strong><small>{({ toc: '목차', photo: '사진', recipe: '레시피', recipespread: '레시피', albumpage: '사진', letter: '편지', text: '텍스트', qr: 'QR 코드' })[item.type] || '콘텐츠'}{(item.elements || []).some((element) => element.type === 'qr') ? ' · QR' : ''}</small></button>)}</div>}
  </section>;
}
// 표지 꾸미기: 사진첩 표지 화면과 같은 공용 편집기(스타일 · 제목 · 글상자 · 사진). 표지 사진은 책에 담은 사진·편지 사진이나 새로 올린 사진에서 고른다.
const COVER_FALLBACK = '우리 가족의 기록';
function coverPhotosOf(draft) {
  const seen = new Set();
  const photos = [];
  if (draft.coverUpload) { photos.push({ id: 'upload', url: draft.coverUpload, name: '직접 올린 표지 사진' }); seen.add(draft.coverUpload); }
  (draft.items || []).forEach((item) => {
    if (!item.image || seen.has(item.image)) return;
    seen.add(item.image);
    photos.push({ id: `item:${item.id}`, url: item.image, name: `${({ photo: '사진', letter: '편지', recipe: '레시피' })[item.type] || '콘텐츠'} · ${item.title || ''}`.trim() });
  });
  return photos;
}
const coverPhotoIdOf = (draft, photos) => (photos.some((photo) => photo.id === draft.coverPhotoId) ? draft.coverPhotoId : photos.find((photo) => photo.url === draft.coverImage)?.id ?? null);
const renderCoverPhoto = (photo) => <img src={photo.url} alt={photo.name} />;
function BookCoverEditor({ draft, setDraft, ratio, setNotice }) {
  const photos = coverPhotosOf(draft);
  const value = { ...draft.coverLayout, title: draft.title || '', photoId: coverPhotoIdOf(draft, photos) };
  const change = (field, next) => {
    if (field === 'title') { setDraft((current) => ({ ...current, title: String(next).slice(0, 40) })); return; }
    if (field === 'photoId') {
      const photo = photos.find((item) => item.id === next);
      setDraft((current) => ({ ...current, coverPhotoId: photo?.id ?? null, coverImage: photo?.url ?? '', coverLayout: { ...current.coverLayout, crop: defaultCoverCrop } }));
      return;
    }
    const clean = sanitizeCoverField(field, next);
    if (clean == null) return;
    setDraft((current) => ({ ...current, coverLayout: { ...current.coverLayout, [field]: clean } }));
  };
  const upload = async (event) => {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    try { const image = await optimizedImage(file); setDraft((current) => ({ ...current, coverUpload: image, coverImage: image, coverPhotoId: 'upload', coverLayout: { ...current.coverLayout, crop: defaultCoverCrop } })); }
    catch { setNotice('표지 사진을 읽지 못했어요.'); }
  };
  const actions = <div className="album-stage__actions"><label className="memory__secondary integrated-book__cover-upload">기기에서 사진 추가<input type="file" accept="image/*" hidden onChange={upload} /></label>{value.photoId && <button type="button" className="memory__secondary" onClick={() => setDraft((current) => ({ ...current, coverPhotoId: null, coverImage: '' }))}>표지 사진 빼기</button>}</div>;
  return <div className="integrated-book__cover-size" style={{ '--cover-ratio': ratio }}>
    <AlbumCoverEditor value={value} photos={photos} onChange={change} renderPhoto={renderCoverPhoto} photoActions={actions} titleLabel="책 제목" fallbackTitle={COVER_FALLBACK} showEmpty={false} />
  </div>;
}
// 4단계 '완성된 책' 미리보기: 표지부터 두 쪽씩 펼쳐 넘겨 보는 디지털북.
const SIZE_LABEL = { square_210: '정사각형 21cm', a5: 'A5', b5: 'B5' };
const COVER_LABEL = { hard: '하드커버', soft: '소프트커버', cloth: '린넨' };
const TYPE_COUNT = [['photo', '사진', '장'], ['recipe', '레시피', '개'], ['letter', '편지', '통'], ['text', '텍스트', '쪽'], ['qr', 'QR 페이지', '쪽']];
function contentSummary(items) {
  return TYPE_COUNT.map(([type, label, unit]) => [label, items.filter((item) => item.type === type).reduce((sum, item) => sum + (item.content?.albumPages ? new Set(item.content.albumPages.flatMap((page) => Object.keys(page.photos || {}))).size : 1), 0), unit]).filter(([, count]) => count).map(([label, count, unit]) => `${label} ${count}${unit}`).join(' · ') || '없음';
}
function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}
function ScaledPage({ page, ratio, width }) {
  const scale = width / 380;
  return <div className="integrated-book__leaf" style={{ width, height: width / ratio }}>
    {page ? <div className="integrated-book__leaf-inner" style={{ transform: `scale(${scale})` }}><PageSheet page={page} ratio={ratio} /></div> : <div className="integrated-book__leaf-blank" />}
  </div>;
}
function FinishedBook({ draft, pages, ratio }) {
  const [ref, width] = useWidth();
  const [spread, setSpread] = useState(0); // 0 = 표지, 1 = 1·2쪽, 2 = 3·4쪽 …
  const spreads = 1 + Math.ceil(pages.length / 2);
  const current = Math.min(spread, spreads - 1);
  const photos = coverPhotosOf(draft);
  const cover = { ...draft.coverLayout, title: draft.title || '', photoId: coverPhotoIdOf(draft, photos) };
  const coverPhoto = photos.find((photo) => photo.id === cover.photoId);
  const pageWidth = Math.max(0, Math.floor(width / 2));
  const left = pages[(current - 1) * 2];
  const right = pages[(current - 1) * 2 + 1];
  const tocCount = pages.filter((entry) => entry.type === 'toc').length;
  const numberOf = (i) => (i < tocCount ? '목차' : String(i - tocCount + 1));
  const start = (current - 1) * 2;
  const label = current === 0 ? '표지' : `${numberOf(start)}${right ? `–${numberOf(start + 1)}` : ''}쪽`;
  return <section className="integrated-book__card integrated-book__finished">
    <p className="memory__eyebrow">PREVIEW · 완성된 책</p>
    <h3>{draft.title || COVER_FALLBACK}</h3>
    <p>{pages.length - tocCount}쪽{tocCount ? ' (목차 별도)' : ''} · {contentSummary(draft.items)} · 실물 책과 디지털북으로 함께 만들어져요.</p>
    <div className="integrated-book__desk" ref={ref}>
      {current === 0
        ? <div className="integrated-book__closed" style={{ '--cover-ratio': ratio }}><div className="integrated-book__cover-size"><CoverSurface value={cover} photo={coverPhoto} renderPhoto={renderCoverPhoto} fallbackTitle={COVER_FALLBACK} showEmpty={false} /></div></div>
        : pageWidth > 0 && <div className="integrated-book__open"><ScaledPage page={left} ratio={ratio} width={pageWidth} /><ScaledPage page={right} ratio={ratio} width={pageWidth} /><span className="integrated-book__gutter" aria-hidden="true" /></div>}
    </div>
    <PageEditorNavigator label={label} hasPrevious={current > 0} hasNext={current < spreads - 1} onPrevious={() => setSpread(current - 1)} onNext={() => setSpread(current + 1)} />
    {pages.length > 0 && <input className="integrated-book__scrub" type="range" min="0" max={spreads - 1} value={current} onChange={(event) => setSpread(Number(event.target.value))} aria-label="펼칠 쪽 고르기" />}
  </section>;
}
async function optimizedImage(blob) {
  if (globalThis.createImageBitmap) {
    try {
      const bitmap = await createImageBitmap(blob);
      const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
      const compressed = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.84));
      if (compressed) blob = compressed;
    } catch { /* 브라우저가 이미지를 디코딩하지 못하면 원본으로 저장 */ }
  }
  return new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(blob); });
}

export default function IntegratedBookMaker() {
  const [draft, setDraft] = useState(DEFAULT);
  const [draftReady, setDraftReady] = useState(false);
  const [flowStep, setFlowStep] = useState(1);
  const [draggedItemId, setDraggedItemId] = useState('');
  const [pageQrs, setPageQrs] = useState([]); // 「QR 전용 페이지」로 넣을 수 있는, 이미 만들어진 QR (주소는 자동)
  const [notice, setNotice] = useState('');
  const [previewIndex, setPreviewIndex] = useState(0);
  const [pickerType, setPickerType] = useState('');
  const [pickerItems, setPickerItems] = useState([]);
  const [pickerSelected, setPickerSelected] = useState([]);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [photoUploadBusy, setPhotoUploadBusy] = useState(false);
  const [letterComposeBook, setLetterComposeBook] = useState(EMPTY_LETTER_BOOK);
  const [letterComposeStage, setLetterComposeStage] = useState('collect');
  const [confirmRecipe, setConfirmRecipe] = useState(null); // 레시피 목록에서 누른 항목: 「통합 책에 추가하시겠어요?」
  const [justAdded, setJustAdded] = useState(''); // 방금 담은 콘텐츠 이름 — 「더 추가하시겠습니까?」 안내에 쓴다
  const showMore = !pickerType && (Boolean(justAdded) || (draft.items || []).length > 0); // 담긴 콘텐츠가 있으면 다시 열어도 4가지 선택이 보인다
  const navigate = useNavigate();
  const cart = useAddToCart();
  useEffect(() => { let active = true; readRecord(KEY).then((saved) => { if (active && saved) setDraft({ ...DEFAULT, ...saved }); }).catch(() => setNotice('이전 초안을 불러오지 못했어요.')).finally(() => { if (active) setDraftReady(true); }); return () => { active = false; }; }, []);
  useEffect(() => { if (draftReady) writeRecord(KEY, draft).catch(() => setNotice('자동 저장에 실패했어요. 사진 크기를 줄여 주세요.')); }, [draft, draftReady]);
  useEffect(() => { setPreviewIndex((index) => Math.min(index, Math.max(0, (draft.pages || []).length + (draft.items?.some((item) => ['photo', 'letter', 'recipe'].includes(item.type)) ? 1 : 0) - 1))); }, [draft.pages?.length]);
  const pages = draft.pages || [];
  const price = estimateIntegratedBook(pages.length, draft);
  const toc = useMemo(() => buildToc(draft.items || [], pages), [draft.items, pages]);
  const tocPages = useMemo(() => buildTocPages(toc, draft.tocLines, pages, draft.items), [toc, draft.tocLines, pages, draft.items]);
  const previewPages = useMemo(() => [...tocPages, ...pages], [tocPages, pages]);
  // 레시피를 앞뒤로 옮긴 뒤에도 옮긴 레시피를 계속 보여 준다
  const focusItemRef = useRef(null);
  useEffect(() => {
    if (!focusItemRef.current) return;
    const at = previewPages.findIndex((entry) => entry.itemId === focusItemRef.current);
    focusItemRef.current = null;
    if (at >= 0) setPreviewIndex(at);
  }, [previewPages]);

  // 새 콘텐츠를 담고, 같은 종류(챕터)끼리 모아 배치한다.
  const withItems = (d, newItems) => ({ ...d, ...organizeByChapter([...d.items, ...newItems.map((item) => (item.content?.albumPages ? { ...item, content: { source: item.content.source || 'album' } } : item))], [...d.pages, ...newItems.flatMap((item) => paginateContentItem(item, id))]) });
  const addContent = (data) => {
    const item = makeItem(data.type, data);
    setDraft((d) => withItems(d, [item]));
    setJustAdded(item.title);
  };
  useEffect(() => {
    if (!draftReady) return;
    let handoff = null;
    try { handoff = JSON.parse(sessionStorage.getItem('re-integrated-book-recipe-handoff') || 'null'); } catch { handoff = null; }
    const list = Array.isArray(handoff?.items) ? handoff.items : handoff?.type === 'recipe' ? [handoff] : [];
    if (!list.length) return;
    sessionStorage.removeItem('re-integrated-book-recipe-handoff');
    list.forEach(addContent);
    setPickerType('');
    setFlowStep(1);
  }, [draftReady]);
  // 서간집을 다 만든 뒤 「다른 것도 추가해 한 권으로」로 오면, 저장된 서간집 초안의 편지를 책에 담는다.
  useEffect(() => {
    if (!draftReady) return;
    let flagged = false;
    let freshDraft = false;
    try { const value = sessionStorage.getItem(LETTER_HANDOFF_KEY); flagged = value === '1' || value === 'new'; freshDraft = value === 'new'; sessionStorage.removeItem(LETTER_HANDOFF_KEY); } catch { flagged = false; }
    let replacing = false;
    try { replacing = sessionStorage.getItem(LETTER_EDIT_KEY) === '1'; sessionStorage.removeItem(LETTER_EDIT_KEY); } catch { replacing = false; }
    if (!flagged) return;
    if (replacing) setDraft((d) => { const ids = new Set(d.items.filter((item) => item.type === 'letter').map((item) => item.id)); return { ...d, items: d.items.filter((item) => !ids.has(item.id)), pages: d.pages.filter((page) => !ids.has(page.itemId)) }; });
    readRecord(freshDraft ? LETTER_BOOK_DRAFT_KEY : 're-letter-book-draft').then((record) => { const letters = record?.book?.letters; if (record?.book?.letterPaper) setDraft((d) => ({ ...d, letterPaper: record.book.letterPaper })); if (Array.isArray(letters) && letters.length) addLetters(letters); }).catch(() => setNotice('서간집을 불러오지 못했어요.'));
  }, [draftReady]);
  // 이 화면에 오면 레시피 챕터 편집 모드는 끝난 것이다(뒤로가기로 곧장 돌아온 경우도 포함)
  useEffect(() => { try { sessionStorage.removeItem(RECIPE_EDIT_KEY); sessionStorage.removeItem(LETTER_MODE_KEY); sessionStorage.removeItem(ALBUM_MODE_KEY); } catch { /* 모드 해제는 선택 사항 */ } }, []);
  // 레시피 챕터 편집을 마치고 돌아오면 편집기에서 만든 쪽으로 레시피 쪽을 바꾼다. 편집하던 단계(미리보기·페이지 편집)로 돌아온다.
  useEffect(() => {
    if (!draftReady) return;
    try { if (sessionStorage.getItem(BOOK_STEP_KEY) === '2') { sessionStorage.removeItem(BOOK_STEP_KEY); setFlowStep(2); } } catch { /* 단계 복귀는 선택 사항 */ }
    let active = true;
    readRecord(RECIPE_SNAPSHOT_KEY).then(async (snapshot) => {
      if (!active || !snapshot) return;
      setDraft((d) => applyRecipeSnapshot(d, snapshot, id));
      await deleteRecord(RECIPE_SNAPSHOT_KEY);
      setNotice('레시피 챕터 편집 내용을 책에 반영했어요.');
    }).catch(() => {});
    return () => { active = false; };
  }, [draftReady]);
  // 사진첩을 새로 만들고 돌아오면(handoff) 고른 사진을 사진첩 챕터로 담는다. 복원본이 있으면 복원본을 쓴다.
  // 사진첩(한 번에 만드는 앨범)을 책의 한 챕터로 담는다: 사진첩에서 편집한 쪽 그대로, 쪽이 없으면 고른 사진을 한 장씩
  const addAlbumFromSnapshot = async (snapshot) => {
    const picked = getSelectedPhotos(snapshot);
    let failed = 0;
    // 사진첩에서 만든 쪽(배치·글상자)이 있으면 그 쪽을 그대로 책의 한 챕터로 담는다
    const designPages = (snapshot.albumDesign?.pages || []).filter((page) => (page.slots || []).some((slot) => slot?.photoId));
    if (designPages.length) {
      const byId = new Map((snapshot.photos || []).map((photo) => [photo.id, photo]));
      const images = {};
      for (const photoId of new Set(designPages.flatMap((page) => page.slots.map((slot) => slot?.photoId).filter(Boolean)))) {
        const photo = byId.get(photoId);
        if (!photo) { failed += 1; continue; }
        try { images[photoId] = photo.image || await optimizedImage(photo.file || await (await fetch((photo.serverId && getRestoredUrl(photo.serverId)) || photo.url)).blob()); } catch { failed += 1; }
      }
      const albumPages = designPages.map((page) => ({
        layout: page.layout, slots: page.slots, boxes: page.boxes || [], texts: page.texts || [],
        photos: Object.fromEntries((page.slots || []).map((slot) => slot?.photoId).filter((photoId) => photoId && images[photoId]).map((photoId) => [photoId, images[photoId]])),
      }));
      addContent({ type: 'photo', title: snapshot.albumDesign?.cover?.title?.trim() || '사진첩', image: Object.values(images)[0] || '', sourceId: 'album', content: { source: 'album', albumPages } });
      if (failed) setNotice(`사진 ${failed}장을 가져오지 못했어요.`);
      return;
    }
    for (const photo of picked) {
      const url = (photo.serverId && getRestoredUrl(photo.serverId)) || photo.url;
      try {
        const image = photo.image || await optimizedImage(photo.file || await (await fetch(url)).blob());
        const title = snapshot.photoInfo?.[photo.id]?.title || photo.name || '사진';
        addContent({ type: 'photo', title, image, sourceId: photo.id, content: { source: 'album', sourceId: photo.id, fileName: photo.file_name || photo.name || '' } });
      } catch { failed += 1; }
    }
    if (failed) setNotice(`사진 ${failed}장을 가져오지 못했어요.`);
  };
  useEffect(() => {
    if (!draftReady) return;
    let flagged = false;
    try { flagged = sessionStorage.getItem(ALBUM_HANDOFF_KEY) === '1'; sessionStorage.removeItem(ALBUM_HANDOFF_KEY); } catch { flagged = false; }
    if (!flagged) { try { sessionStorage.removeItem(ALBUM_EDIT_KEY); } catch { /* 표시 해제는 선택 사항 */ } return; }
    setFlowStep(1);
    // 사진첩 챕터 편집에서 돌아온 경우: 편집하던 사진첩을 지우고 편집한 내용으로 다시 담는다
    let editId = null;
    try { editId = sessionStorage.getItem(ALBUM_EDIT_KEY); sessionStorage.removeItem(ALBUM_EDIT_KEY); } catch { editId = null; }
    const editSnapshot = albumDraft.snapshot();
    const hasContent = (editSnapshot.albumDesign?.pages || []).some((entry) => (entry.slots || []).some((slot) => slot?.photoId)) || getSelectedPhotos(editSnapshot).length > 0;
    if (editId && editId !== '1' && hasContent) setDraft((d) => ({ ...d, items: d.items.filter((item) => item.id !== editId), pages: d.pages.filter((page) => page.itemId !== editId) }));
    addAlbumFromSnapshot(albumDraft.snapshot());
  }, [draftReady]);
  const albumSession = useAlbumSession();
  // 서버에 저장된 사진첩: 사진을 불러와 자동 배치한 쪽으로 책에 담는다(서버에는 사진과 사양만 있고 쪽 배치는 저장하지 않는다)
  const addServerAlbum = async ({ projectId, title }) => {
    try {
      const { photos } = await fetchAlbum(projectId);
      const usable = (photos || []).filter((photo) => photo.url);
      if (!usable.length) { setNotice('이 사진첩에는 담을 사진이 없어요.'); return; }
      const mapped = usable.map((photo) => ({ id: photo.id, url: photo.url, name: photo.file_name || '사진', width: photo.width, height: photo.height }));
      const pages = createAlbumPages(mapped, {}, 'square', Math.max(1, Math.ceil(mapped.length / 4)));
      await addAlbumFromSnapshot({ photos: mapped, photoInfo: {}, selectedIds: mapped.map((photo) => photo.id), albumDesign: { pages, cover: { title } } });
    } catch { setNotice('사진첩을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'); }
  };
  const startAlbumFlow = () => {
    try { sessionStorage.setItem(ALBUM_MODE_KEY, '1'); } catch { /* 모드 표시는 선택 사항 */ }
    // 책에서는 만드는 방식을 다시 묻지 않고 「한 번에 만드는 앨범」으로 바로 시작한다(사진첩 방식 선택 화면과 같은 처리)
    if (!albumSession.session) { navigate('/my/login', { state: { from: '/album/collect' } }); return; }
    albumDraft.setMode('once');
    navigate('/album/collect');
  };
  const startLetterFlow = async () => {
    try { sessionStorage.setItem(LETTER_MODE_KEY, '1'); } catch { /* 모드 표시는 선택 사항 */ }
    // 책에서 새로 만드는 서간집은 늘 빈 초안에서 시작한다(내 서간집 초안의 편지가 미리 보이지 않게)
    try { await deleteRecord(LETTER_BOOK_DRAFT_KEY); } catch { /* 지우지 못해도 이어서 진행 */ }
    navigate('/make/letter-book');
  };
  const startRecipeFlow = () => {
    // 책 전용 새 초안으로 시작한다: 예전에 책에서 만들다 둔 초안은 비우고, 내 레시피북의 작성 중 레시피는 건드리지 않는다
    try { localStorage.removeItem(`recipe-draft-v1:${NEW_RECIPE_SCOPE}`); sessionStorage.setItem('re-integrated-book-recipe-mode', '1'); } catch { /* current tab mode is optional */ }
    navigate('/recipe/new');
  };
  const openPicker = async (type) => {
    setPickerType(type); setPickerItems([]); setPickerSelected([]); setPickerLoading(true); setNotice('');
    try {
      if (type === 'photo') {
        const source = albumDraft.snapshot();
        const local = source.photos.map((photo) => ({ id: `local:${photo.id}`, title: photo.name || photo.title || '사진', detail: '이 기기 사진첩', image: photo.url, payload: photo }));
        setPickerItems(local);
      } else if (type === 'recipe') {
        const existingRecipes = CHAPTERS.flatMap((chapter) => chapter.items).map((recipe) => {
          const example = RECIPE_EXAMPLES[recipe.id] || {};
          return { id: `recipe:${recipe.id}`, title: recipe.name, detail: `${recipe.by} · ${recipe.how}`, ready: recipeHandoffItems([{ recipe: `m${recipe.id}` }], {})[0], payload: { id: recipe.id, title: recipe.name, by: recipe.by, meta: example.meta || '', ingredients: example.ingredients || [], steps: example.steps || [] } };
        });
        // 내가 만들어 둔 레시피가 있으면 맨 위에 보인다
        const mine = loadRecipeDraft();
        const mineReady = mine?.recipeName?.trim() ? recipeHandoffItems([{ recipe: 'cur' }], mine)[0] : null;
        // 책에서 새로 제작해 두고 담지 않은 레시피(책 전용 저장소)
        const forBook = loadRecipeDraft(NEW_RECIPE_SCOPE);
        const forBookReady = forBook?.recipeName?.trim() ? recipeHandoffItems([{ recipe: 'cur' }], forBook)[0] : null;
        setPickerItems([
          ...(forBookReady ? [{ id: 'recipe:book', title: forBookReady.title, detail: '책에서 새로 제작한 레시피', ready: forBookReady, payload: {} }] : []),
          ...(mineReady ? [{ id: 'recipe:cur', title: mineReady.title, detail: '내가 만든 레시피', ready: mineReady, payload: {} }] : []),
          ...existingRecipes,
        ]);
      } else if (type === 'album') {
        const snapshot = albumDraft.snapshot();
        const pages = (snapshot.albumDesign?.pages || []).filter((page) => (page.slots || []).some((slot) => slot?.photoId));
        const photoCount = pages.length ? new Set(pages.flatMap((page) => page.slots.map((slot) => slot?.photoId).filter(Boolean))).size : getSelectedPhotos(snapshot).length;
        const local = photoCount ? [{ id: 'album:draft', title: snapshot.albumDesign?.cover?.title?.trim() || '내 사진첩', detail: `이 기기 · 사진 ${photoCount}장${pages.length ? ` · ${pages.length}쪽` : ''}`, ready: { kind: 'album', snapshot }, payload: {} }] : [];
        setPickerItems(local);
        // 로그인했다면 서버에 저장된 사진첩도 함께 보인다(이 기기에서 작업 중인 것과 같은 사진첩은 한 번만)
        if (albumSession.session) {
          try {
            const { albums } = await fetchAlbums();
            const mine = snapshot.serverProjectId;
            const server = (albums || []).filter((album) => album.id !== mine).map((album) => ({ id: `album:server:${album.id}`, title: album.title || '우리 가족의 사진첩', detail: `저장된 사진첩 · 사진 ${album.photoCount}장`, ready: { kind: 'serverAlbum', projectId: album.id, title: album.title }, payload: {} }));
            setPickerItems([...local, ...server]);
          } catch { setNotice('저장된 사진첩 목록을 불러오지 못했어요.'); }
        }
      } else if (type === 'letterbook') {
        const record = await readRecord('re-letter-book-draft');
        const letters = Array.isArray(record?.book?.letters) ? record.book.letters : [];
        setPickerItems(letters.length ? [{ id: 'letterbook:draft', title: record.book.title?.trim() || '내 서간집', detail: `편지 ${letters.length}통`, ready: { kind: 'letters', letters }, payload: {} }] : []);
      } else if (type === 'letter') {
        setLetterComposeBook({ ...EMPTY_LETTER_BOOK, letters: [] });
        setLetterComposeStage('collect');
        setPickerLoading(false);
        return;
      }
    } catch { setNotice('저장된 콘텐츠를 불러오지 못했어요.'); }
    finally { setPickerLoading(false); }
  };
  const addUploadedPhotosToPicker = async (files) => {
    const images = [...(files || [])].filter((file) => file.type.startsWith('image/'));
    if (!images.length) return;
    setPhotoUploadBusy(true);
    try {
      const added = await Promise.all(images.map(async (file) => {
        const image = await optimizedImage(file);
        const photoId = id();
        return { id: `upload:${photoId}`, title: file.name.replace(/\.[^.]+$/, '') || '업로드한 사진', detail: '직접 업로드', image, payload: { id: photoId, name: file.name, image } };
      }));
      setPickerItems((items) => [...added, ...items]);
      setPickerSelected((selected) => [...added.map((item) => item.id), ...selected]);
    } catch {
      setNotice('사진을 불러오지 못했어요. 다른 사진 파일을 선택해 주세요.');
    } finally {
      setPhotoUploadBusy(false);
    }
  };
  const addPickedContent = async () => {
    const selected = pickerItems.filter((item) => pickerSelected.includes(item.id));
    if (pickerType === 'photo') {
      for (const item of selected) {
        try {
          const photo = item.payload;
          const image = photo.image || await optimizedImage(photo.file || await (await fetch(photo.url)).blob());
          addContent({ type: 'photo', title: item.title, image, sourceId: photo.id, content: { source: 'photo', sourceId: photo.id, fileName: photo.file_name || photo.name || '' } });
        } catch { setNotice('일부 사진을 가져오지 못했어요.'); }
      }
    } else if (pickerType === 'recipe') {
      for (const item of selected) {
        const recipe = item.payload;
        addContent({ type: 'recipe', title: recipe.title, sourceId: `m${recipe.id}`, body: [recipe.meta, ...(recipe.ingredients || []).map((value) => `${value[0]} ${value[1]}`), ...(recipe.steps || [])].filter(Boolean).join('\n'), content: { meta: recipe.meta, author: recipe.by, ingredients: recipe.ingredients, steps: recipe.steps } });
      }
    }
    setPickerType(''); setPickerSelected([]);
    if (!selected.length) setNotice('콘텐츠를 하나 이상 선택해 주세요.');
  };
  const addComposedLetters = async () => addLetters(letterComposeBook.letters);
  const addLetters = async (letters) => {
    for (const letter of letters) {
      const sourceFiles = [...(letter.files || []), ...(letter.sides || []), ...(letter.relatedPhotos || [])];
      const attachments = (await Promise.all(sourceFiles.map(async (file) => {
        const value = typeof file === 'string' ? file : file?.data || file?.url || file?.src;
        if (typeof value !== 'string') return null;
        if (value.startsWith('data:image/')) return value;
        try { return await optimizedImage(await (await fetch(value)).blob()); } catch { return null; }
      }))).filter(Boolean);
      const { files: _files, sides: _sides, relatedPhotos: _relatedPhotos, ...nativeLetter } = letter;
      addContent({ type: 'letter', title: letter.title || '편지', body: letter.text || '', image: attachments[0] || '', attachments: attachments.slice(1), sourceId: letter.id, content: nativeLetter });
    }
    setPickerType('');
    setFlowStep(1);
  };
  const addTextPage = () => {
    const item = makeItem('text', { title: '텍스트 페이지', body: '' });
    setDraft((d) => withItems(d, [item]));
  };
  const fillMinimumPages = () => setDraft((d) => {
    const count = Math.max(0, 20 - d.pages.length);
    const items = Array.from({ length: count }, (_, index) => makeItem('text', { title: `빈 페이지 ${index + 1}`, body: '' }));
    return withItems(d, items);
  });
  // 만들어 둔 QR 의 주소로 QR만 크게 담은 쪽을 추가한다. 주소를 직접 적을 필요가 없다.
  const addQrPage = async (qr) => {
    try {
      const image = await QRCode.toDataURL(qr.url, { margin: 1, width: 480, color: { dark: '#3b2f27', light: '#ffffff' } });
      const item = makeItem('qr', { title: qr.title, body: qr.url, image });
      setDraft((d) => withItems(d, [item]));
      setNotice(`'${qr.title}' QR 페이지를 책 끝에 추가했어요.`);
    } catch { setNotice('QR을 만들지 못했어요.'); }
  };
  // 페이지 편집(끌기·글상자) 되돌리기 / 다시 실행 — 사진첩 편집과 같은 방식. 같은 글상자에 이어 입력하면 한 번으로 묶는다.
  const historyRef = useRef({ past: [], future: [], key: null });
  const [, bumpHistory] = useState(0);
  const editPage = (pageId, patch, key = null) => {
    const h = historyRef.current;
    if (!(key && key === h.key)) h.past = [...h.past, draft.pages].slice(-30);
    h.future = []; h.key = key;
    setDraft((d) => ({ ...d, pages: d.pages.map((page) => (page.id === pageId ? { ...page, ...patch } : page)) }));
    bumpHistory((n) => n + 1);
  };
  const pageHistory = {
    canUndo: historyRef.current.past.length > 0, canRedo: historyRef.current.future.length > 0,
    undo: () => { const h = historyRef.current; if (!h.past.length) return; const previous = h.past[h.past.length - 1]; h.past = h.past.slice(0, -1); h.future = [...h.future, draft.pages]; h.key = null; setDraft((d) => ({ ...d, pages: previous })); bumpHistory((n) => n + 1); },
    redo: () => { const h = historyRef.current; if (!h.future.length) return; const next = h.future[h.future.length - 1]; h.future = h.future.slice(0, -1); h.past = [...h.past, draft.pages]; h.key = null; setDraft((d) => ({ ...d, pages: next })); bumpHistory((n) => n + 1); },
  };
  const changePage = (pageId, patch) => setDraft((d) => ({ ...d, pages: d.pages.map((page) => page.id === pageId ? { ...page, ...patch } : page) }));
  const [chapter, setChapter] = useState(null); // 편집 중인 챕터 이름(「사진첩」 「서간집」 「레시피」, 목차는 「목차」)
  const activeChapter = chapter === '목차' || toc.some((entry) => entry.chapter === chapter) ? chapter : (toc.length === 1 ? toc[0].chapter : null);
  // 챕터 안에서 쪽 순서를 한 칸 바꾼다(미리보기에서 챕터 밖으로는 넘어가지 않는다).
  const movePageIn = (pageId, delta, after) => {
    const index = draft.pages.findIndex((page) => page.id === pageId);
    const neighbor = draft.pages[index + delta];
    if (index < 0 || !neighbor) return;
    setDraft((d) => { const at = d.pages.findIndex((page) => page.id === pageId); const pagesNext = [...d.pages]; [pagesNext[at], pagesNext[at + delta]] = [pagesNext[at + delta], pagesNext[at]]; return { ...d, pages: pagesNext }; });
    after?.();
  };
  // 챕터(사진첩 · 서간집 · 레시피) 통째로 앞뒤 순서를 바꾼다. 목차 순서도 함께 바뀐다.
  const moveChapter = (label, delta) => setDraft((d) => {
    let previous = null;
    const labelOf = new Map();
    for (const item of d.items) { const value = CHAPTER_LABEL[item.type] || previous; if (value) { labelOf.set(item.id, value); previous = value; } }
    const order = [...new Set(d.items.map((item) => labelOf.get(item.id)).filter(Boolean))];
    const at = order.indexOf(label);
    const to = at + delta;
    if (at < 0 || to < 0 || to >= order.length) return d;
    [order[at], order[to]] = [order[to], order[at]];
    const rank = (itemId) => { const found = order.indexOf(labelOf.get(itemId)); return found < 0 ? order.length : found; };
    const items = [...d.items].sort((a, b) => rank(a.id) - rank(b.id));
    const pagesNext = [...d.pages].sort((a, b) => rank(a.itemId) - rank(b.itemId));
    return { ...d, ...organizeByChapter(items, pagesNext) };
  });
  const deleteItem = (itemId) => setDraft((d) => ({ ...d, items: d.items.filter((item) => item.id !== itemId), pages: d.pages.filter((page) => page.itemId !== itemId) }));
  const movePage = (index, delta) => setDraft((d) => { const moved = moveContentGroup(d.pages, d.items, index, delta); return { ...d, ...organizeByChapter(moved.items, moved.pages) }; });
  const moveItemTo = (sourceId, targetId) => {
    if (!sourceId || !targetId || sourceId === targetId) return;
    setDraft((d) => {
      const items = [...d.items];
      const from = items.findIndex((item) => item.id === sourceId);
      const to = items.findIndex((item) => item.id === targetId);
      if (from < 0 || to < 0) return d;
      const [moved] = items.splice(from, 1);
      items.splice(to, 0, moved);
      const pages = items.flatMap((item) => d.pages.filter((page) => page.itemId === item.id));
      return { ...d, ...organizeByChapter(items, pages) };
    });
  };
  const deletePage = (pageId) => setDraft((d) => {
    const target = d.pages.find((page) => page.id === pageId);
    const pages = d.pages.filter((page) => page.id !== pageId);
    return { ...d, pages, items: target && pages.some((page) => page.itemId === target.itemId) ? d.items : d.items.filter((item) => item.id !== target?.itemId) };
  });
  const estimateText = useMemo(() => `${pages.length}쪽 · 예상 ${price.toLocaleString('ko-KR')}원 (기본 20쪽 포함)`, [pages.length, price]);

  const [shrinking, setShrinking] = useState(false);
  const finish = async () => {
    if (!draft.title.trim()) { setNotice('책 제목을 입력해 주세요.'); return; }
    if (pages.length < 20) { setNotice('현재 사진첩 기준에 맞춰 최소 20쪽을 구성해 주세요. 빈 페이지를 추가할 수 있어요.'); return; }
    const itemIndex = draft.items.map(({ body: _body, image: _image, attachments: _attachments, ...item }) => (item.content && 'registry' in item.content ? { ...item, content: { source: item.content.source } } : item));
    setShrinking(true);
    let fitted;
    try {
      fitted = await fitBookPayload({ version: 1, size: draft.size, paper: draft.paper, coverImage: draft.coverImage, coverColor: draft.coverColor, coverLayout: draft.coverLayout || {}, pages, items: itemIndex, toc, tocRows: tocPages.flatMap((page) => page.content.rows), recipeSnapshot: draft.recipeSnapshot || null, pageCount: pages.length });
    } catch { setNotice('사진을 정리하지 못했어요. 잠시 후 다시 시도해 주세요.'); return; } finally { setShrinking(false); }
    if (fitted.tooLarge) { setNotice(`책에 담긴 사진이 너무 커서(${(fitted.size / 1048576).toFixed(0)}MB) 담을 수 없어요. 사진 수를 줄이거나 일부 쪽을 빼 주세요.`); return; }
    if (fitted.reduced) setNotice(`사진 용량이 커서 인쇄 가능한 범위에서 크기를 줄여 담았어요. (${(fitted.size / 1048576).toFixed(0)}MB)`);
    cart.add({ productType: 'integrated-book', title: draft.title.trim(), deliveryType: 'print', quantity: 1, cover: draft.cover, integratedBook: fitted.book },
      draft.withKeyring ? { redirectTo: '/make/nfc-keyring', state: { startFresh: true, withBook: draft.title.trim() } } : undefined);
  };

  return <LetterPaperContext.Provider value={draft.letterPaper || null}><RecipeSnapshotContext.Provider value={draft.recipeSnapshot || null}><main className="memory integrated-book"><header className="memory__header"><Link to="/" aria-label="뒤로 가기" onClick={(event) => { if (flowStep > 1) { event.preventDefault(); setFlowStep((step) => step - 1); } }}>‹</Link><h1>책 만들기</h1><span /></header><div className="memory__body">
<nav className="integrated-book__steps" aria-label="책 만들기 단계">{['콘텐츠 고르기', '미리보기·페이지 편집', '표지 꾸미기', '주문·완성 확인'].map((label, index) => <button key={label} type="button" className={flowStep === index + 1 ? 'is-active' : ''} onClick={() => setFlowStep(index + 1)}><span>{index + 1}</span>{label}</button>)}</nav>
    <p className="memory__eyebrow">ONE BOOK · MANY MEMORIES</p><h2>사진과 레시피, 편지를<br />한 권으로 엮어요</h2><p>콘텐츠를 추가하고 순서를 정한 뒤 전체 책을 미리 볼 수 있어요.</p>
{flowStep === 1 && (    <section className="integrated-book__card"><label>책 제목<input maxLength="40" value={draft.title} onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))} placeholder="예: 우리 가족의 기록" /></label>
      {showMore && <div className="integrated-book__more" role="group" aria-label="더 추가하기">{justAdded ? <p><b>「{justAdded}」</b>을(를) 책에 담았어요. 더 추가하시겠습니까?</p> : <p>이 책에는 콘텐츠 {draft.items.length}개가 담겨 있어요. 더 추가하시겠습니까?</p>}<div className="integrated-book__source-actions"><button type="button" onClick={() => { setJustAdded(''); startAlbumFlow(); }}>사진첩 만들기</button><button type="button" onClick={() => { setJustAdded(''); startLetterFlow(); }}>서간집 만들기</button><button type="button" onClick={() => { setJustAdded(''); startRecipeFlow(); }}>레시피 만들기</button><button type="button" aria-pressed={draft.withKeyring} onClick={() => setDraft((d) => ({ ...d, withKeyring: !d.withKeyring }))}>NFC 키링 함께 주문{draft.withKeyring ? ' ✓' : ''}</button></div><small>종류가 다른 콘텐츠는 챕터로 나뉘어 담기고, 책 맨 앞에 목차가 생겨요. NFC 키링은 이 책을 주문할 때 함께 만들어요.</small></div>}
      {!showMore && <><h3>새로 만들어 책에 담기</h3><p>사진첩·서간집·레시피를 만들어 책에 담아요. 하나를 담으면 다른 종류도 이어서 추가할 수 있어요.</p><div className="integrated-book__source-actions"><button type="button" onClick={startAlbumFlow}>사진첩 만들기</button><button type="button" onClick={startLetterFlow}>서간집 만들기</button><button type="button" onClick={startRecipeFlow}>레시피 만들기</button></div></>}<p className="integrated-book__existing">이미 만들어 둔 것 담기 · <button type="button" onClick={() => openPicker('album')}>사진첩 고르기</button> · <button type="button" onClick={() => openPicker('letterbook')}>서간집 고르기</button> · <button type="button" onClick={() => openPicker('recipe')}>레시피 고르기</button></p>
      {confirmRecipe && <div className="integrated-book__dialog-backdrop" role="presentation"><div className="integrated-book__dialog" role="dialog" aria-modal="true" aria-labelledby="integrated-recipe-confirm"><h2 id="integrated-recipe-confirm">통합 책에 추가하시겠어요?</h2><p>「{confirmRecipe.title}」을(를) 책의 한 챕터로 담아요.</p><div><button type="button" onClick={() => setConfirmRecipe(null)}>아니요</button><button type="button" className="is-primary" onClick={() => { const ready = confirmRecipe.ready; if (ready?.kind === 'album') addAlbumFromSnapshot(ready.snapshot); else if (ready?.kind === 'serverAlbum') addServerAlbum(ready); else if (ready?.kind === 'letters') addLetters(ready.letters); else if (ready) addContent(ready); setConfirmRecipe(null); setPickerType(''); setFlowStep(1); }}>예, 추가할게요</button></div></div></div>}
      {pickerType && <section className="integrated-book__picker" aria-label={`${pickerType} 선택`}><div className="integrated-book__section-head"><h4>{({ photo: '사진 선택', letter: '편지 선택', recipe: '레시피 선택', album: '사진첩 선택', letterbook: '서간집 선택' })[pickerType]}</h4><span>{pickerType === 'photo' && <button type="button" onClick={startAlbumFlow}>사진첩 새로 만들기</button>}<button type="button" onClick={() => setPickerType('')}>닫기</button></span></div>{pickerType === 'photo' && <label className="integrated-book__photo-upload">사진 업로드<input type="file" accept="image/*" multiple onChange={(e) => { addUploadedPhotosToPicker(e.target.files); e.target.value = ''; }} /></label>}{pickerType === 'letter' ? <LetterCollection book={letterComposeBook} setBook={setLetterComposeBook} stage={letterComposeStage} setStage={setLetterComposeStage} onPreview={addComposedLetters} primaryLabel={letterComposeStage === 'collect' ? '편지 편집하기' : '편지를 책에 추가'} /> : pickerLoading ? <p role="status">저장된 콘텐츠를 불러오는 중이에요.</p> : pickerItems.length ? <><p>{pickerType === 'photo' ? '사진을 업로드하거나 기존 사진을 골라 주세요. 선택한 콘텐츠는 각각 독립된 페이지로 추가돼요.' : '이미 만들어 둔 것을 누르면 책에 추가할 수 있어요.'}</p><div className="integrated-book__picker-list">{pickerItems.map((item) => ['recipe', 'album', 'letterbook'].includes(pickerType) ? <button type="button" key={item.id} className="integrated-book__picker-item" onClick={() => setConfirmRecipe(item)}><span><strong>{item.title}</strong>{item.detail && <small>{item.detail}</small>}</span></button> : <label key={item.id} className="integrated-book__picker-item"><input type="checkbox" checked={pickerSelected.includes(item.id)} onChange={() => setPickerSelected((list) => list.includes(item.id) ? list.filter((value) => value !== item.id) : [...list, item.id])} />{item.image && <img src={item.image} alt="" />}<span><strong>{item.title}</strong>{item.detail && <small>{item.detail}</small>}{pickerType === 'letter' && item.payload.text && <small>{item.payload.text.slice(0, 100)}</small>}{pickerType === 'recipe' && item.payload.body && <small>{item.payload.body.slice(0, 120)}</small>}</span></label>)}</div>{!['recipe', 'album', 'letterbook'].includes(pickerType) && <button type="button" className="memory__primary" disabled={!pickerSelected.length || photoUploadBusy} onClick={addPickedContent}>선택한 {pickerSelected.length}개를 책에 추가</button>}</> : <p>{pickerType === 'photo' ? '업로드한 사진이 여기에 표시돼요. 사진을 업로드한 뒤 원하는 사진을 선택해 주세요.' : pickerType === 'album' ? '이 기기에 만들어 둔 사진첩이 아직 없어요. 「사진첩 만들기」로 새로 만들 수 있어요.' : pickerType === 'letterbook' ? '이 기기에 만들어 둔 서간집이 아직 없어요. 「서간집 만들기」로 새로 만들 수 있어요.' : '선택할 저장 콘텐츠가 없어요. 이 기기에 저장된 콘텐츠가 있는지 확인해 주세요.'}</p>}{photoUploadBusy && <p role="status">사진을 불러오는 중이에요.</p>}</section>}

    </section>
)}
    {flowStep === 2 && (<>
    <BookPreview chapter={activeChapter} setChapter={setChapter} movePageIn={movePageIn} deletePage={deletePage} setDraft={setDraft} pages={previewPages} index={Math.min(previewIndex, Math.max(0, previewPages.length - 1))} setIndex={setPreviewIndex} draft={draft} changePage={changePage} setNotice={setNotice} editPage={editPage} history={pageHistory} />
    {activeChapter === '목차' && <section className="integrated-book__card integrated-book__chapter-items">
      <h3>챕터 순서</h3>
      <p>챕터를 앞뒤로 옮기면 책 속 순서와 목차가 함께 바뀌어요.</p>
      <ol className="integrated-book__order-list">{toc.map((entry, order) => <li key={entry.chapter}>
        <strong>{order + 1}. {entry.chapter}</strong>
        <span className="integrated-book__order-actions"><button type="button" disabled={!order} onClick={() => moveChapter(entry.chapter, -1)}>앞으로</button><button type="button" disabled={order === toc.length - 1} onClick={() => moveChapter(entry.chapter, 1)}>뒤로</button></span>
      </li>)}</ol>
    </section>}
    {activeChapter === '목차' && <IntegratedTocEditor draft={draft} setDraft={setDraft} toc={toc} setNotice={setNotice} />}
    {activeChapter && activeChapter !== '목차' && <section className="integrated-book__card integrated-book__chapter-items">
      {activeChapter === '레시피' && (() => {
        // 레시피북 편집기의 「쪽 → 페이지 순서」와 같은 방식: 지금 보는 레시피를 앞뒤로 옮기고, 책 순서 목록을 눌러 그 레시피로 이동한다.
        const recipes = draft.items.filter((item) => CHAPTER_LABEL[item.type] === '레시피');
        const shown = previewPages[Math.min(previewIndex, previewPages.length - 1)];
        const currentId = recipes.some((item) => item.id === shown?.itemId) ? shown.itemId : recipes[0]?.id;
        const at = recipes.findIndex((item) => item.id === currentId);
        const firstDraftPage = draft.pages.findIndex((entry) => entry.itemId === currentId);
        const shift = 1 - tocPages.length;
        const spanOf = (item) => { const found = previewPages.map((entry, i) => (entry.itemId === item.id ? i : -1)).filter((i) => i >= 0); return { first: found[0], from: found[0] + shift, to: found.at(-1) + shift }; };
        const move = (delta) => { focusItemRef.current = currentId; movePage(firstDraftPage, delta); };
        return <>
          <h3>레시피 순서</h3>
          <div className="integrated-book__recipe-order-actions">
            <button type="button" disabled={at <= 0} onClick={() => move(-1)}>← 앞으로 옮기기</button>
            <button type="button" disabled={at < 0 || at >= recipes.length - 1} onClick={() => move(1)}>뒤로 옮기기 →</button>
            <button type="button" disabled={recipes.length < 1} onClick={() => { if (window.confirm('지금 보는 레시피를 책에서 뺄까요?')) deleteItem(currentId); }}>이 레시피 빼기</button>
          </div>
          <p className="integrated-book__album-hint">책 순서 (지금 보는 레시피가 진하게 보여요)</p>
          <ol className="integrated-book__recipe-order">{recipes.map((item) => { const span = spanOf(item); return <li key={item.id}><button type="button" aria-current={item.id === currentId ? 'true' : undefined} onClick={() => setPreviewIndex(span.first)}><b>{span.from === span.to ? `${span.from}쪽` : `${span.from}–${span.to}쪽`}</b><span>{item.title || '레시피'}</span></button></li>; })}</ol>
          <p className="integrated-book__album-hint">레시피를 옮기면 이어지는 쪽도 함께 움직이고 목차도 바뀌어요.</p>
        </>;
      })()}
      {activeChapter === '서간집' && <><h3>{activeChapter} 콘텐츠 순서</h3>
      <ol className="integrated-book__order-list">{draft.items.filter((item) => CHAPTER_LABEL[item.type] === activeChapter).map((item, order, list) => { const firstPage = draft.pages.findIndex((page) => page.itemId === item.id); const count = draft.pages.filter((page) => page.itemId === item.id).length; return <li key={item.id}>
        {item.image && <img src={item.image} alt="" />}<strong>{order + 1}. {item.title || activeChapter}</strong><small>{count}쪽</small>
        <span className="integrated-book__order-actions"><button type="button" disabled={!order} onClick={() => movePage(firstPage, -1)}>앞으로</button><button type="button" disabled={order === list.length - 1} onClick={() => movePage(firstPage, 1)}>뒤로</button><button type="button" onClick={() => deleteItem(item.id)}>삭제</button></span>
      </li>; })}</ol></>}
      <details className="integrated-book__add-pages" onToggle={(event) => { if (event.currentTarget.open) setPageQrs(savedQrs()); }}><summary>페이지 더하기 <small>텍스트 · 빈 페이지 · QR</small></summary>
        <div className="integrated-book__add-grid"><button type="button" onClick={addTextPage}>텍스트 페이지</button><button type="button" onClick={() => { const item = makeItem('text', { title: '빈 페이지', body: '' }); setDraft((d) => withItems(d, [item])); }}>빈 페이지</button><button type="button" disabled={pages.length >= 20} onClick={fillMinimumPages}>20쪽까지 빈 페이지 채우기</button></div>
        <div className="integrated-book__add-qr-block"><strong>QR 전용 페이지</strong>
          <p>사진첩·레시피북에서 만든 목소리·영상 QR을 골라 QR만 담은 쪽을 추가해요. 연결 주소는 자동으로 들어가요.</p>
          {pageQrs.length ? <ul>{pageQrs.map((qr) => <li key={qr.id}><span><b>{qr.title}</b><small>{qr.source} · {QR_KIND_LABEL[qr.kind] || 'QR'}</small></span><button type="button" onClick={() => addQrPage(qr)}>페이지로 추가</button></li>)}</ul>
            : <p className="integrated-book__add-qr-empty">아직 만들어 둔 QR이 없어요. 사진첩이나 레시피북에서 QR을 만들면 여기에 나와요. 사진·영상 파일은 미리보기의 「이 페이지에 QR 넣기」에서 바로 QR로 만들 수 있어요.</p>}
        </div>
      </details>
    </section>}
    </>)}
    {flowStep === 3 && <section className="integrated-book__card integrated-book__cover-card"><h3>우리만의 책을 꾸며볼까요?</h3><p>표지 스타일, 제목 글씨체, 사진을 골라 나만의 표지를 만들어 보세요. 표지 사진은 책에 담은 사진·편지 사진에서 고를 수 있어요.</p>
      <BookCoverEditor draft={draft} setDraft={setDraft} ratio={PAGE_RATIO[draft.size] ?? 1} setNotice={setNotice} />
      <h3>제작 사양</h3><div className="integrated-book__settings"><label>표지 종류<select value={draft.cover} onChange={(event) => setDraft((current) => ({ ...current, cover: event.target.value }))}><option value="hard">하드커버</option><option value="soft">소프트커버</option><option value="cloth">린넨</option></select></label><label>판형<select value={draft.size} onChange={(event) => setDraft((current) => ({ ...current, size: event.target.value }))}><option value="square_210">정사각형</option><option value="a5">A5</option><option value="b5">B5</option></select></label><label>내지<select value={draft.paper} onChange={(event) => setDraft((current) => ({ ...current, paper: event.target.value }))}><option value="matte">무광</option><option value="gloss">유광</option><option value="cream">크림</option></select></label></div><p>{estimateText}</p></section>}{flowStep === 4 && <FinishedBook draft={draft} pages={previewPages} ratio={PAGE_RATIO[draft.size] ?? 1} />}{flowStep === 4 && <section className="integrated-book__card"><h3>주문·완성 확인</h3><p>책 제목과 구성, 제작 사양을 확인한 뒤 장바구니에 담아 주세요.</p><dl className="integrated-book__order-summary"><div><dt>책 제목</dt><dd>{draft.title || '제목을 입력해 주세요'}</dd></div><div><dt>페이지</dt><dd>{pages.length}쪽</dd></div><div><dt>콘텐츠</dt><dd>{contentSummary(draft.items)}</dd></div><div><dt>제작 사양</dt><dd>{SIZE_LABEL[draft.size] || draft.size} · {COVER_LABEL[draft.cover] || draft.cover} · 내지 {PAPER_LABEL[draft.paper] || draft.paper}</dd></div><div><dt>NFC 키링</dt><dd>{draft.withKeyring ? '함께 주문 (책을 담은 뒤 키링 만들기로 이동)' : '주문하지 않음'}</dd></div><div><dt>예상 금액</dt><dd>{price.toLocaleString('ko-KR')}원{draft.withKeyring ? ' (키링 별도)' : ''}</dd></div></dl><p>{estimateText}</p></section>}{flowStep === 4 && <label className="integrated-book__keyring-option"><input type="checkbox" checked={Boolean(draft.withKeyring)} onChange={(e) => setDraft((d) => ({ ...d, withKeyring: e.target.checked }))} /><span><strong>NFC 키링도 함께 주문</strong><small>책을 장바구니에 담은 뒤 키링 만들기로 이어져요. 키링도 담으면 한 번에 결제할 수 있어요.</small></span></label>}{flowStep === 4 && pages.length < 20 && <div className="integrated-book__minimum-pages"><p>실물 책은 최소 20쪽이 필요해요. 현재 {pages.length}쪽이라 주문할 수 없습니다.</p><button type="button" onClick={fillMinimumPages}>빈 페이지를 추가해 20쪽으로 맞추기</button></div>}<div className="integrated-book__step-controls">{flowStep > 1 && <button type="button" onClick={() => setFlowStep((step) => step - 1)}>이전 단계</button>}{flowStep < 4 && <button type="button" className="memory__primary" disabled={flowStep === 1 && pages.length === 0} onClick={() => setFlowStep((step) => step + 1)}>{flowStep === 1 ? '미리보기·페이지 편집으로 이동' : flowStep === 2 ? '표지 꾸미기로 이동' : '주문·완성 확인으로 이동'}</button>}</div>
    {notice && <p role="status" className="integrated-book__notice">{notice}</p>}{cart.error && <p role="alert">{cart.error}</p>}
    {flowStep === 4 && pages.length < 20 && <div className="integrated-book__min-pages" role="alert"><p>지금 책이 <b>{pages.length}쪽</b>이에요. 인쇄하려면 최소 <b>20쪽</b>이 필요해서 {20 - pages.length}쪽이 더 있어야 장바구니에 담을 수 있어요.</p><button type="button" onClick={fillMinimumPages}>빈 페이지 {20 - pages.length}쪽 채우기</button></div>}
    {flowStep === 4 && !draft.title.trim() && <p className="integrated-book__fine" role="alert">책 제목을 입력해야 장바구니에 담을 수 있어요. 1단계 「콘텐츠 고르기」에서 입력해 주세요.</p>}
    {flowStep === 4 && <button type="button" className="memory__primary integrated-book__submit" disabled={cart.pending || shrinking || pages.length < 20} onClick={finish}>{shrinking ? '사진 용량 맞추는 중…' : cart.pending ? '장바구니에 담는 중…' : '주문 확인하고 장바구니 담기'}</button>}
    <p className="integrated-book__fine">자동 저장 중 · 이 기기의 브라우저에 저장돼요. 견적과 인쇄 규격은 실제 제작 조건을 확인해야 합니다.</p>
  </div></main></RecipeSnapshotContext.Provider></LetterPaperContext.Provider>;
}
