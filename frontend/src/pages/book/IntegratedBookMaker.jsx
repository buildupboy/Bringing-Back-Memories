import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import { useAddToCart } from '../cart/useAddToCart.js';
import { albumDraft } from '../album/albumDraft.js';
import { readRecord, writeRecord } from '../memories/localStore.js';
import LetterCollection from '../memories/LetterCollection.jsx';
import { CHAPTERS } from '../recipe/mock.js';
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
  const previewPage = pages[previewIndex] || pages[0];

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
      cover: draft.cover, integratedBook: { version: 1, size: draft.size, paper: draft.paper, coverImage: draft.coverImage, coverColor: draft.coverColor, pages, items: itemIndex, pageCount: pages.length } });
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
      {pages.length === 0 ? <p>아직 콘텐츠가 없어요. 사진·레시피·편지를 추가해 주세요.</p> : <ol className="integrated-book__pages">{pages.map((page, index) => <li key={page.id}>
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
    <section className="integrated-book__card"><h3>전체 미리보기</h3><p>{pages.length ? `${previewIndex + 1} / ${pages.length}쪽` : '콘텐츠를 추가하면 미리보기가 여기에 표시돼요.'}</p>{previewPage && <div className={`integrated-book__preview integrated-book__preview--${previewPage.type}`}><BookPageArtwork page={previewPage} />{(previewPage.elements || []).map((element) => element.type === 'qr' ? <img className="integrated-book__preview-qr" key={element.id} src={element.image} alt="페이지 QR 코드" /> : <p className="integrated-book__preview-note" key={element.id}>{element.text || '텍스트 상자'}</p>)}</div>}{pages.length > 1 && <div className="integrated-book__thumbs">{pages.map((page, i) => <button key={page.id} type="button" className={i === previewIndex ? 'is-active' : ''} onClick={() => setPreviewIndex(i)} aria-label={`${i + 1}쪽 미리보기`}>{page.image ? <img src={page.image} alt="" /> : <span>{page.type === 'qr' ? 'QR' : page.title || i + 1}</span>}</button>)}</div>}</section>

    </>)}
    {flowStep === 3 && <section className="integrated-book__card"><h3>표지 꾸미기</h3><p>책 앞표지에 들어갈 제목과 사진, 표지 스타일을 정해 주세요.</p><label>표지 제목<input maxLength="40" value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} placeholder="우리 가족의 기록" /></label><label>표지 사진<input type="file" accept="image/*" onChange={async (event) => { const file = event.target.files?.[0]; if (!file) return; const image = await optimizedImage(file); setDraft((current) => ({ ...current, coverImage: image })); event.target.value = ''; }} /></label>{draft.coverImage && <button type="button" onClick={() => setDraft((current) => ({ ...current, coverImage: '' }))}>표지 사진 빼기</button>}<div className="integrated-book__settings"><label>표지 종류<select value={draft.cover} onChange={(event) => setDraft((current) => ({ ...current, cover: event.target.value }))}><option value="hard">하드커버</option><option value="soft">소프트커버</option><option value="cloth">린넨</option></select></label><label>표지 색상<select value={draft.coverColor} onChange={(event) => setDraft((current) => ({ ...current, coverColor: event.target.value }))}><option value="#eee2d3">따뜻한 베이지</option><option value="#e6ded0">차분한 회색</option><option value="#e7e9dc">연한 올리브</option><option value="#e8d9d2">부드러운 분홍</option></select></label><label>판형<select value={draft.size} onChange={(event) => setDraft((current) => ({ ...current, size: event.target.value }))}><option value="square_210">정사각형</option><option value="a5">A5</option><option value="b5">B5</option></select></label><label>내지<select value={draft.paper} onChange={(event) => setDraft((current) => ({ ...current, paper: event.target.value }))}><option value="matte">무광</option><option value="gloss">유광</option><option value="cream">크림</option></select></label></div><div className="integrated-book__cover-preview" style={{ backgroundColor: draft.coverColor }}><span>우리의 기록</span>{draft.coverImage && <img src={draft.coverImage} alt="표지 사진 미리보기" />}<strong>{draft.title || '책 제목'}</strong></div><p>{estimateText}</p></section>}{flowStep === 4 && <section className="integrated-book__card"><h3>주문·완성 확인</h3><p>책 제목과 구성, 제작 사양을 확인한 뒤 장바구니에 담아 주세요.</p><dl className="integrated-book__order-summary"><div><dt>책 제목</dt><dd>{draft.title || '제목을 입력해 주세요'}</dd></div><div><dt>페이지</dt><dd>{pages.length}쪽</dd></div><div><dt>콘텐츠</dt><dd>{draft.items.length}개 · {draft.items.map((item) => item.type === 'photo' ? '사진' : item.type === 'letter' ? '편지' : item.type === 'recipe' ? '레시피' : item.type === 'qr' ? 'QR' : '텍스트').join(', ') || '없음'}</dd></div><div><dt>제작 사양</dt><dd>{draft.size} · {draft.cover === 'hard' ? '하드커버' : draft.cover === 'soft' ? '소프트커버' : '린넨'} · {draft.paper}</dd></div><div><dt>예상 금액</dt><dd>{price.toLocaleString('ko-KR')}원</dd></div></dl><p>{estimateText}</p></section>}{flowStep === 4 && pages.length < 20 && <div className="integrated-book__minimum-pages"><p>실물 책은 최소 20쪽이 필요해요. 현재 {pages.length}쪽이라 주문할 수 없습니다.</p><button type="button" onClick={fillMinimumPages}>빈 페이지를 추가해 20쪽으로 맞추기</button></div>}<div className="integrated-book__step-controls">{flowStep > 1 && <button type="button" onClick={() => setFlowStep((step) => step - 1)}>이전 단계</button>}{flowStep < 4 && <button type="button" className="memory__primary" disabled={flowStep === 1 && pages.length === 0} onClick={() => setFlowStep((step) => step + 1)}>{flowStep === 1 ? '미리보기·페이지 편집으로 이동' : flowStep === 2 ? '표지 꾸미기로 이동' : '주문·완성 확인으로 이동'}</button>}</div>
    {notice && <p role="status" className="integrated-book__notice">{notice}</p>}{cart.error && <p role="alert">{cart.error}</p>}
    {flowStep === 4 && <button type="button" className="memory__primary integrated-book__submit" disabled={cart.pending || pages.length < 20} onClick={finish}>{cart.pending ? '장바구니에 담는 중…' : '주문 확인하고 장바구니 담기'}</button>}
    <p className="integrated-book__fine">자동 저장 중 · 이 기기의 브라우저에 저장돼요. 견적과 인쇄 규격은 실제 제작 조건을 확인해야 합니다.</p>
  </div></main>;
}
