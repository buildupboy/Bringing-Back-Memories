import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import { useAddToCart } from '../cart/useAddToCart.js';
import { albumDraft } from '../album/albumDraft.js';
import { readRecord, writeRecord } from '../memories/localStore.js';
import LetterCollection from '../memories/LetterCollection.jsx';
import { CHAPTERS, QRS as RECIPE_QRS } from '../recipe/mock.js';
import { albumQrUrl } from '../album/AlbumQrCode.jsx';
import { publishMemory } from '../../api/memoryPublication.api.js';
import { PageEditorNavigator } from '../album/AlbumEditorControls.jsx';
import AlbumCoverEditor from '../album/AlbumCoverEditor.jsx';
import { CoverSurface } from '../album/AlbumCover.jsx';
import { defaultCoverCrop, sanitizeCoverField } from '../album/albumCover.js';
import { RECIPE_EXAMPLES } from '../recipe/recipeExamples.js';
import { estimateIntegratedBook, moveContentGroup, paginateContentItem } from './integratedBook.js';
import './IntegratedBookMaker.css';

const KEY = 're-integrated-book-draft-v1';
const DEFAULT = { title: '', size: 'square_210', paper: 'matte', cover: 'hard', coverImage: '', coverColor: '#eee2d3', items: [], pages: [] };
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
function BookPageArtwork({ page }) {
  const content = page.content || {};
  if (page.type === 'photo') return <div className="integrated-book__art integrated-book__art--photo"><img src={page.image} alt="책 사진" /></div>;
  if (page.type === 'letter') return <article className="integrated-book__art integrated-book__art--letter"><header><span>{content.type || '편지'}</span><h4>{page.title || content.title || '편지'}</h4><p>{[content.date, content.author, content.recipient && `받는 사람 · ${content.recipient}`].filter(Boolean).join('  ·  ')}</p></header>{content.storyBefore && <p className="integrated-book__letter-story">{content.storyBefore}</p>}{content.text && <p className="integrated-book__letter-copy">{content.text}</p>}{content.storyAfter && <p className="integrated-book__letter-story">{content.storyAfter}</p>}{page.image && <img className="integrated-book__letter-image" src={page.image} alt="편지에 첨부된 사진" />}</article>;
  if (page.type === 'recipe') {
    const ingredients = (content.ingredients || []).map((value) => Array.isArray(value) ? { name: value[0], amount: value[1] } : value);
    const steps = (content.steps || []).map((value) => typeof value === 'string' ? value : value?.t || value?.text || '').filter(Boolean);
    return <article className="integrated-book__art integrated-book__art--recipe"><header><span>우리 집 레시피</span><h4>{page.title}</h4><p>{[content.author, content.meta, content.servings].filter(Boolean).join('  ·  ')}</p></header><section><h5>재료</h5><ul>{ingredients.map((value, index) => <li key={index}><span>{value.name}</span><b>{value.amount}</b></li>)}</ul></section><section><h5>만드는 법</h5><ol>{steps.map((step, index) => <li key={index}><span>{index + 1}</span><p>{step}</p></li>)}</ol></section></article>;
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
    <BookPageArtwork page={page} />
    {elements.filter((element) => element.type !== 'qr').map((element) => <p className="integrated-book__preview-note" key={element.id}>{element.text || '텍스트 상자'}</p>)}
    {qrs.length > 0 && <div className="integrated-book__page-qrs">{qrs.map((element) => <PageQr key={element.id} element={element} />)}</div>}
  </div>;
}
// 사진첩 '페이지 꾸미기' 미리보기와 같은 구성: 책 틀 · 쪽 넘기기 · 전체 페이지 보기 · 이 페이지에 QR 넣기
function BookPreview({ pages, index, setIndex, draft, changePage, setNotice }) {
  const [showAll, setShowAll] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [fileQrs, setFileQrs] = useState([]); // 이번에 파일로 만든 QR (다른 쪽에도 다시 넣을 수 있게 목록에 남긴다)
  const [uploading, setUploading] = useState('');
  const saved = useMemo(() => (qrOpen ? savedQrs() : []), [qrOpen]);
  const qrs = [...fileQrs, ...saved];
  const ratio = PAGE_RATIO[draft.size] ?? 1;
  const page = pages[index] || pages[0];
  if (!page) return <section className="integrated-book__card"><h3>전체 미리보기</h3><p>콘텐츠를 추가하면 미리보기가 여기에 표시돼요.</p></section>;
  const placed = (qr) => (page.elements || []).find((element) => element.type === 'qr' && element.qrId === qr.id);
  const toggleQr = async (qr) => {
    const existing = placed(qr);
    if (existing) { changePage(page.id, { elements: page.elements.filter((element) => element !== existing) }); return; }
    if ((page.elements || []).filter((element) => element.type === 'qr').length >= 3) { setNotice('한 페이지에는 QR을 3개까지 넣을 수 있어요.'); return; }
    try {
      const image = await QRCode.toDataURL(qr.url, { margin: 1, width: 480, color: { dark: '#3b2f27', light: '#ffffff' } });
      changePage(page.id, { elements: [...(page.elements || []), { id: id(), type: 'qr', qrId: qr.id, kind: qr.kind, title: qr.title, url: qr.url, image }] });
      setNotice(`${index + 1}쪽에 '${qr.title}' QR을 넣었어요.`);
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
    <div className="integrated-book__section-head"><h3>전체 미리보기</h3><span className="integrated-book__page-count">{index + 1} / {pages.length}쪽</span></div>
    <p>페이지를 넘겨 보며 필요한 곳을 고쳐 주세요. QR을 넣으면 책에 인쇄될 모습 그대로 보여요.</p>
    <div className="album-editor__book integrated-book__frame">
      <PageSheet page={page} ratio={ratio} />
      <p className="album-editor__paper-label">{index + 1}쪽 · 내지 {PAPER_LABEL[draft.paper] || draft.paper}</p>
    </div>
    <PageEditorNavigator label={`${index + 1} / ${pages.length}페이지`} hasPrevious={index > 0} hasNext={index < pages.length - 1} onPrevious={() => setIndex(index - 1)} onNext={() => setIndex(index + 1)} />
    <div className="integrated-book__preview-actions">
      <button type="button" aria-pressed={qrOpen} onClick={() => setQrOpen((open) => !open)}>이 페이지에 QR 넣기</button>
      <button type="button" aria-pressed={showAll} onClick={() => setShowAll((open) => !open)}>전체 페이지 보기</button>
      <button type="button" onClick={() => document.getElementById(`integrated-page-${page.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>이 페이지 편집</button>
    </div>
    {qrOpen && <div className="integrated-book__qr-picker">
      <strong>만들어 둔 QR</strong>
      <p>사진첩 · 레시피북에서 만든 목소리 · 영상 QR이에요. 누르면 지금 보는 {index + 1}쪽에 들어가고, 한 번 더 누르면 빠져요.</p>
      <label className={`integrated-book__qr-file${uploading ? ' is-busy' : ''}`}><input type="file" accept="image/*,video/*" disabled={Boolean(uploading)} onChange={(event) => { makeFileQr(event.target.files?.[0]); event.target.value = ''; }} /><b>{uploading || '＋ 사진 · 영상 파일로 QR 만들기'}</b><small>파일을 올리면 찍었을 때 그 사진·영상이 열리는 QR이 {index + 1}쪽에 들어가요.</small></label>
      {qrs.length ? <ul>{qrs.map((qr) => { const on = Boolean(placed(qr)); return <li key={qr.id}><button type="button" aria-pressed={on} onClick={() => toggleQr(qr)}><span className={`integrated-book__qr-source is-${qr.source === '사진첩' ? 'album' : qr.source === '레시피북' ? 'recipe' : 'file'}`}>{qr.source}</span><span className="integrated-book__qr-title">{qr.title}<small>{QR_KIND_LABEL[qr.kind] || 'QR'}</small></span><em>{on ? '넣음 ✓' : '넣기'}</em></button></li>; })}</ul> : <p>아직 만들어 둔 QR이 없어요.</p>}
    </div>}
    {showAll && <div className="album-editor__all-pages integrated-book__all-pages">{pages.map((item, i) => <button key={item.id} type="button" className={`album-editor__page-tile${i === index ? ' is-current' : ''}`} onClick={() => { setIndex(i); setShowAll(false); }}><span className="integrated-book__mini" style={{ aspectRatio: ratio }}><PageSheet page={item} ratio={ratio} mini /></span><strong>{i + 1}쪽</strong><small>{({ photo: '사진', recipe: '레시피', letter: '편지', text: '텍스트', qr: 'QR 코드' })[item.type] || '콘텐츠'}{(item.elements || []).some((element) => element.type === 'qr') ? ' · QR' : ''}</small></button>)}</div>}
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
  return TYPE_COUNT.map(([type, label, unit]) => [label, items.filter((item) => item.type === type).length, unit]).filter(([, count]) => count).map(([label, count, unit]) => `${label} ${count}${unit}`).join(' · ') || '없음';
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
  const label = current === 0 ? '표지' : `${(current - 1) * 2 + 1}${right ? `–${(current - 1) * 2 + 2}` : ''}쪽`;
  return <section className="integrated-book__card integrated-book__finished">
    <p className="memory__eyebrow">PREVIEW · 완성된 책</p>
    <h3>{draft.title || COVER_FALLBACK}</h3>
    <p>{pages.length}쪽 · {contentSummary(draft.items)} · 실물 책과 디지털북으로 함께 만들어져요.</p>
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
  const [qrUrl, setQrUrl] = useState('');
  const [qrData, setQrData] = useState('');
  const [notice, setNotice] = useState('');
  const [previewIndex, setPreviewIndex] = useState(0);
  const [pickerType, setPickerType] = useState('');
  const [pickerItems, setPickerItems] = useState([]);
  const [pickerSelected, setPickerSelected] = useState([]);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [photoUploadBusy, setPhotoUploadBusy] = useState(false);
  const [letterComposeBook, setLetterComposeBook] = useState(EMPTY_LETTER_BOOK);
  const [letterComposeStage, setLetterComposeStage] = useState('collect');
  const navigate = useNavigate();
  const cart = useAddToCart();
  useEffect(() => { let active = true; readRecord(KEY).then((saved) => { if (active && saved) setDraft({ ...DEFAULT, ...saved }); }).catch(() => setNotice('이전 초안을 불러오지 못했어요.')).finally(() => { if (active) setDraftReady(true); }); return () => { active = false; }; }, []);
  useEffect(() => { if (draftReady) writeRecord(KEY, draft).catch(() => setNotice('자동 저장에 실패했어요. 사진 크기를 줄여 주세요.')); }, [draft, draftReady]);
  useEffect(() => { setPreviewIndex((index) => Math.min(index, Math.max(0, (draft.pages || []).length - 1))); }, [draft.pages?.length]);
  const pages = draft.pages || [];
  const price = estimateIntegratedBook(pages.length, draft);

  const addContent = (data) => {
    const item = makeItem(data.type, data);
    setDraft((d) => ({ ...d, items: [...d.items, item], pages: [...d.pages, ...paginateContentItem(item, id)] }));
    setNotice(`${item.title} 콘텐츠를 책에 추가했어요.`);
  };
  useEffect(() => {
    if (!draftReady) return;
    let handoff = null;
    try { handoff = JSON.parse(sessionStorage.getItem('re-integrated-book-recipe-handoff') || 'null'); } catch { handoff = null; }
    if (handoff?.type !== 'recipe') return;
    sessionStorage.removeItem('re-integrated-book-recipe-handoff');
    addContent(handoff);
    setPickerType('');
    setFlowStep(1);
  }, [draftReady]);
  const startRecipeFlow = () => {
    try { sessionStorage.setItem('re-integrated-book-recipe-mode', '1'); } catch { /* current tab mode is optional */ }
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
          return { id: `recipe:${recipe.id}`, title: recipe.name, detail: `${recipe.by} · ${recipe.how}`, payload: { id: recipe.id, title: recipe.name, by: recipe.by, meta: example.meta || '', ingredients: example.ingredients || [], steps: example.steps || [] } };
        });
        setPickerItems(existingRecipes);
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
  const addComposedLetters = async () => {
    for (const letter of letterComposeBook.letters) {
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
    setDraft((d) => ({ ...d, items: [...d.items, item], pages: [...d.pages, ...paginateContentItem(item, id)] }));
  };
  const fillMinimumPages = () => setDraft((d) => {
    const count = Math.max(0, 20 - d.pages.length);
    const items = Array.from({ length: count }, (_, index) => makeItem('text', { title: `빈 페이지 ${index + 1}`, body: '' }));
    return { ...d, items: [...d.items, ...items], pages: [...d.pages, ...items.flatMap((item) => paginateContentItem(item, id))] };
  });
  const addQrPage = () => {
    if (!qrData) return;
    const item = makeItem('qr', { title: 'QR 코드', body: qrUrl, image: qrData });
    setDraft((d) => ({ ...d, items: [...d.items, item], pages: [...d.pages, ...paginateContentItem(item, id)] }));
    setQrUrl(''); setQrData('');
  };
  const changePage = (pageId, patch) => setDraft((d) => ({ ...d, pages: d.pages.map((page) => page.id === pageId ? { ...page, ...patch } : page) }));
  const movePage = (index, delta) => setDraft((d) => ({ ...d, ...moveContentGroup(d.pages, d.items, index, delta) }));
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
      return { ...d, items, pages };
    });
  };
  const deletePage = (pageId) => setDraft((d) => {
    const target = d.pages.find((page) => page.id === pageId);
    const pages = d.pages.filter((page) => page.id !== pageId);
    return { ...d, pages, items: target && pages.some((page) => page.itemId === target.itemId) ? d.items : d.items.filter((item) => item.id !== target?.itemId) };
  });
  const generateQr = async () => { try { setQrData(await QRCode.toDataURL(qrUrl, { margin: 1, width: 480 })); } catch { setNotice('올바른 QR 연결 주소를 입력해 주세요.'); } };
  const estimateText = useMemo(() => `${pages.length}쪽 · 예상 ${price.toLocaleString('ko-KR')}원 (기본 20쪽 포함)`, [pages.length, price]);

  const finish = () => {
    if (!draft.title.trim()) { setNotice('책 제목을 입력해 주세요.'); return; }
    if (pages.length < 20) { setNotice('현재 사진첩 기준에 맞춰 최소 20쪽을 구성해 주세요. 빈 페이지를 추가할 수 있어요.'); return; }
    const itemIndex = draft.items.map(({ body: _body, image: _image, attachments: _attachments, ...item }) => item);
    cart.add({ productType: 'integrated-book', title: draft.title.trim(), deliveryType: 'print', quantity: 1,
      cover: draft.cover, integratedBook: { version: 1, size: draft.size, paper: draft.paper, coverImage: draft.coverImage, coverColor: draft.coverColor, coverLayout: draft.coverLayout || {}, pages, items: itemIndex, pageCount: pages.length } });
  };

  return <main className="memory integrated-book"><header className="memory__header"><Link to="/" aria-label="뒤로 가기">‹</Link><h1>책 만들기</h1><span /></header><div className="memory__body">
<nav className="integrated-book__steps" aria-label="책 만들기 단계">{['콘텐츠 고르기', '미리보기·페이지 편집', '표지 꾸미기', '주문·완성 확인'].map((label, index) => <button key={label} type="button" className={flowStep === index + 1 ? 'is-active' : ''} onClick={() => setFlowStep(index + 1)}><span>{index + 1}</span>{label}</button>)}</nav>
    <p className="memory__eyebrow">ONE BOOK · MANY MEMORIES</p><h2>사진과 레시피, 편지를<br />한 권으로 엮어요</h2><p>콘텐츠를 추가하고 순서를 정한 뒤 전체 책을 미리 볼 수 있어요.</p>
{flowStep === 1 && (    <section className="integrated-book__card"><label>책 제목<input maxLength="40" value={draft.title} onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))} placeholder="예: 우리 가족의 기록" /></label>
      <h3>책에 넣을 콘텐츠</h3><p>사진·편지·레시피를 원하는 순서로 여러 번 추가할 수 있어요.</p><div className="integrated-book__source-actions"><button type="button" onClick={() => openPicker('photo')}>사진 고르기</button><button type="button" onClick={() => openPicker('letter')}>편지 고르기</button><button type="button" onClick={() => openPicker('recipe')}>레시피 고르기</button></div>
      {pickerType && <section className="integrated-book__picker" aria-label={`${pickerType} 선택`}><div className="integrated-book__section-head"><h4>{({ photo: '사진 선택', letter: '편지 선택', recipe: '레시피 선택' })[pickerType]}</h4><button type="button" onClick={() => setPickerType('')}>닫기</button></div>{pickerType === 'photo' && <label className="integrated-book__photo-upload">사진 업로드<input type="file" accept="image/*" multiple onChange={(e) => { addUploadedPhotosToPicker(e.target.files); e.target.value = ''; }} /></label>}{pickerType === 'letter' ? <LetterCollection book={letterComposeBook} setBook={setLetterComposeBook} stage={letterComposeStage} setStage={setLetterComposeStage} onPreview={addComposedLetters} primaryLabel={letterComposeStage === 'collect' ? '편지 편집하기' : '편지를 책에 추가'} /> : pickerLoading ? <p role="status">저장된 콘텐츠를 불러오는 중이에요.</p> : pickerItems.length ? <><p>{pickerType === 'photo' ? '사진을 업로드하거나 기존 사진을 골라 주세요.' : '여러 항목을 고를 수 있어요.'} 선택한 콘텐츠는 각각 독립된 페이지로 추가돼요.</p><div className="integrated-book__picker-list">{pickerItems.map((item) => <label key={item.id} className="integrated-book__picker-item"><input type="checkbox" checked={pickerSelected.includes(item.id)} onChange={() => setPickerSelected((list) => list.includes(item.id) ? list.filter((value) => value !== item.id) : [...list, item.id])} />{item.image && <img src={item.image} alt="" />}<span><strong>{item.title}</strong>{item.detail && <small>{item.detail}</small>}{pickerType === 'letter' && item.payload.text && <small>{item.payload.text.slice(0, 100)}</small>}{pickerType === 'recipe' && item.payload.body && <small>{item.payload.body.slice(0, 120)}</small>}</span></label>)}</div><button type="button" className="memory__primary" disabled={!pickerSelected.length || photoUploadBusy} onClick={addPickedContent}>선택한 {pickerSelected.length}개를 책에 추가</button></> : <p>{pickerType === 'photo' ? '업로드한 사진이 여기에 표시돼요. 사진을 업로드한 뒤 원하는 사진을 선택해 주세요.' : '선택할 저장 콘텐츠가 없어요. 이 기기에 저장된 콘텐츠가 있는지 확인해 주세요.'}</p>}{photoUploadBusy && <p role="status">사진을 불러오는 중이에요.</p>}</section>}

    </section>
)}
    {flowStep === 2 && <section className="integrated-book__card"><h3>페이지 순서</h3>{draft.items.length ? <ol className="integrated-book__order-list">{draft.items.map((item, index) => { const itemPages = pages.filter((page) => page.itemId === item.id); return <li key={item.id} draggable onDragStart={() => setDraggedItemId(item.id)} onDragEnd={() => setDraggedItemId('')} onDragOver={(event) => event.preventDefault()} onDrop={() => { moveItemTo(draggedItemId, item.id); setDraggedItemId(''); }} className={draggedItemId === item.id ? 'is-dragging' : ''}><span className="integrated-book__drag-handle" aria-hidden="true">&#x2807;</span>{item.image && <img src={item.image} alt="" />}<strong>{index + 1}. {item.title || item.type}</strong><small>{item.type} ? {itemPages.length}쪽</small></li>; })}</ol> : <p>먼저 콘텐텐를 골라주세요.</p>}</section>}
    {flowStep === 2 && (<>
    <section className="integrated-book__card"><div className="integrated-book__section-head"><h3>페이지 순서와 내용</h3><button type="button" onClick={addTextPage}>텍스트 페이지 추가</button></div>
      {pages.length === 0 ? <p>아직 콘텐츠가 없어요. 사진·레시피·편지를 추가해 주세요.</p> : <ol className="integrated-book__pages">{pages.map((page, index) => <li key={page.id} id={`integrated-page-${page.id}`}>
        <div className="integrated-book__page-top"><strong>{index + 1}쪽 · {({ photo: '사진', recipe: '레시피', letter: '편지', text: '텍스트', qr: 'QR 코드' })[page.type] || '콘텐츠'}</strong><span><button type="button" disabled={!index} onClick={() => movePage(index, -1)}>위로</button><button type="button" disabled={index === pages.length - 1} onClick={() => movePage(index, 1)}>아래로</button><button type="button" onClick={() => deletePage(page.id)}>삭제</button></span></div>
        {page.image && <img className="integrated-book__page-image" src={page.image} alt={page.title} />}
        {page.type === 'photo' && <label>사진 교체<input type="file" accept="image/*" onChange={async (event) => { const file = event.target.files?.[0]; if (!file) return; const image = await optimizedImage(file); changePage(page.id, { image }); setDraft((d) => ({ ...d, items: d.items.map((item) => item.id === page.itemId ? { ...item, image, fileName: file.name } : item) })); event.target.value = ''; }} /></label>}
        <label>페이지 제목<input value={page.title} onChange={(e) => changePage(page.id, { title: e.target.value })} /></label>
        {page.type !== 'photo' && !page.content && <label>페이지 내용<textarea rows="3" value={page.body} onChange={(e) => changePage(page.id, { body: e.target.value })} /></label>}
        <NativeContent item={page} />
        <div className="integrated-book__elements"><strong>페이지 요소</strong>{(page.elements || []).map((element, elementIndex) => <div key={element.id || elementIndex}>{element.type === 'qr' ? <img src={element.image} alt="QR 요소" /> : <textarea value={element.text} onChange={(e) => changePage(page.id, { elements: page.elements.map((x, i) => i === elementIndex ? { ...x, text: e.target.value } : x) })} />}<button type="button" onClick={() => changePage(page.id, { elements: page.elements.filter((_, i) => i !== elementIndex) })}>요소 삭제</button></div>)}
          <button type="button" onClick={() => changePage(page.id, { elements: [...(page.elements || []), { id: id(), type: 'text', text: '' }] })}>텍스트 상자 추가</button>
          <details><summary>QR 요소 추가</summary><label>연결 주소<input type="url" value={qrUrl} onChange={(e) => setQrUrl(e.target.value)} placeholder="https://..." /></label><button type="button" disabled={!qrUrl.startsWith('http')} onClick={async () => { try { const image = await QRCode.toDataURL(qrUrl, { margin: 1, width: 480 }); changePage(page.id, { elements: [...(page.elements || []), { id: id(), type: 'qr', image, url: qrUrl }] }); } catch { setNotice('올바른 QR 연결 주소를 입력해 주세요.'); } }}>현재 페이지에 QR 놓기</button></details>
        </div>
      </li>)}</ol>}
      <div className="integrated-book__source-actions"><button type="button" onClick={() => { const item = makeItem('text', { title: '빈 페이지', body: '' }); setDraft((d) => ({ ...d, items: [...d.items, item], pages: [...d.pages, ...paginateContentItem(item, id)] })); }}>빈 페이지 추가</button><button type="button" disabled={pages.length >= 20} onClick={fillMinimumPages}>20쪽 기준까지 빈 페이지 채우기</button></div>
    </section>
    <section className="integrated-book__card"><h3>독립 QR 페이지</h3><label>연결 주소<input type="url" value={qrUrl} onChange={(e) => setQrUrl(e.target.value)} placeholder="https://..." /></label><button type="button" disabled={!qrUrl.startsWith('http')} onClick={async () => { const data = await QRCode.toDataURL(qrUrl, { margin: 1, width: 480 }); setQrData(data); }}>QR 미리 만들기</button>{qrData && <div className="integrated-book__qr-add"><img src={qrData} alt="생성된 QR 코드" /><button type="button" onClick={addQrPage}>독립 페이지로 추가</button></div>}</section>
    <BookPreview pages={pages} index={Math.min(previewIndex, Math.max(0, pages.length - 1))} setIndex={setPreviewIndex} draft={draft} changePage={changePage} setNotice={setNotice} />

    </>)}
    {flowStep === 3 && <section className="integrated-book__card integrated-book__cover-card"><h3>우리만의 책을 꾸며볼까요?</h3><p>표지 스타일, 제목 글씨체, 사진을 골라 나만의 표지를 만들어 보세요. 표지 사진은 책에 담은 사진·편지 사진에서 고를 수 있어요.</p>
      <BookCoverEditor draft={draft} setDraft={setDraft} ratio={PAGE_RATIO[draft.size] ?? 1} setNotice={setNotice} />
      <h3>제작 사양</h3><div className="integrated-book__settings"><label>표지 종류<select value={draft.cover} onChange={(event) => setDraft((current) => ({ ...current, cover: event.target.value }))}><option value="hard">하드커버</option><option value="soft">소프트커버</option><option value="cloth">린넨</option></select></label><label>판형<select value={draft.size} onChange={(event) => setDraft((current) => ({ ...current, size: event.target.value }))}><option value="square_210">정사각형</option><option value="a5">A5</option><option value="b5">B5</option></select></label><label>내지<select value={draft.paper} onChange={(event) => setDraft((current) => ({ ...current, paper: event.target.value }))}><option value="matte">무광</option><option value="gloss">유광</option><option value="cream">크림</option></select></label></div><p>{estimateText}</p></section>}{flowStep === 4 && <FinishedBook draft={draft} pages={pages} ratio={PAGE_RATIO[draft.size] ?? 1} />}{flowStep === 4 && <section className="integrated-book__card"><h3>주문·완성 확인</h3><p>책 제목과 구성, 제작 사양을 확인한 뒤 장바구니에 담아 주세요.</p><dl className="integrated-book__order-summary"><div><dt>책 제목</dt><dd>{draft.title || '제목을 입력해 주세요'}</dd></div><div><dt>페이지</dt><dd>{pages.length}쪽</dd></div><div><dt>콘텐츠</dt><dd>{contentSummary(draft.items)}</dd></div><div><dt>제작 사양</dt><dd>{SIZE_LABEL[draft.size] || draft.size} · {COVER_LABEL[draft.cover] || draft.cover} · 내지 {PAPER_LABEL[draft.paper] || draft.paper}</dd></div><div><dt>예상 금액</dt><dd>{price.toLocaleString('ko-KR')}원</dd></div></dl><p>{estimateText}</p></section>}{flowStep === 4 && pages.length < 20 && <div className="integrated-book__minimum-pages"><p>실물 책은 최소 20쪽이 필요해요. 현재 {pages.length}쪽이라 주문할 수 없습니다.</p><button type="button" onClick={fillMinimumPages}>빈 페이지를 추가해 20쪽으로 맞추기</button></div>}<div className="integrated-book__step-controls">{flowStep > 1 && <button type="button" onClick={() => setFlowStep((step) => step - 1)}>이전 단계</button>}{flowStep < 4 && <button type="button" className="memory__primary" disabled={flowStep === 1 && pages.length === 0} onClick={() => setFlowStep((step) => step + 1)}>{flowStep === 1 ? '미리보기·페이지 편집으로 이동' : flowStep === 2 ? '표지 꾸미기로 이동' : '주문·완성 확인으로 이동'}</button>}</div>
    {notice && <p role="status" className="integrated-book__notice">{notice}</p>}{cart.error && <p role="alert">{cart.error}</p>}
    {flowStep === 4 && <button type="button" className="memory__primary integrated-book__submit" disabled={cart.pending || pages.length < 20} onClick={finish}>{cart.pending ? '장바구니에 담는 중…' : '주문 확인하고 장바구니 담기'}</button>}
    <p className="integrated-book__fine">자동 저장 중 · 이 기기의 브라우저에 저장돼요. 견적과 인쇄 규격은 실제 제작 조건을 확인해야 합니다.</p>
  </div></main>;
}
