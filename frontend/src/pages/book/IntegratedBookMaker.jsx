import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import { useAddToCart } from '../cart/useAddToCart.js';
import { albumDraft } from '../album/albumDraft.js';
import { readRecord, writeRecord } from '../memories/localStore.js';
import { fetchAlbum as fetchAlbumProject } from '../../api/photo.api.js';
import { fetchSelectableAlbums } from '../../api/shelf.api.js';
import { fetchMemoryBackup } from '../../api/memoryBackup.api.js';
import { CHAPTERS } from '../recipe/mock.js';
import { RECIPE_EXAMPLES } from '../recipe/recipeExamples.js';
import { estimateIntegratedBook, moveContentGroup, paginateContentItem } from './integratedBook.js';
import './IntegratedBookMaker.css';

const KEY = 're-integrated-book-draft-v1';
const DEFAULT = { title: '', size: 'square_210', paper: 'matte', cover: 'hard', items: [], pages: [] };
const id = () => crypto.randomUUID();
const makeItem = (type, data = {}) => ({ id: id(), type, title: data.title || ({ photo: '사진', recipe: '새 레시피', letter: '새 편지' }[type]), ...data });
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
  const [entry, setEntry] = useState({ type: 'letter', title: '', body: '' });
  const [qrUrl, setQrUrl] = useState('');
  const [qrData, setQrData] = useState('');
  const [notice, setNotice] = useState('');
  const [sourceAlbums, setSourceAlbums] = useState([]);
  const [sourceAlbumId, setSourceAlbumId] = useState('');
  const [sourcePhotos, setSourcePhotos] = useState([]);
  const [selectedSourcePhotos, setSelectedSourcePhotos] = useState([]);
  const [previewIndex, setPreviewIndex] = useState(0);
  const cart = useAddToCart();
  useEffect(() => { let active = true; readRecord(KEY).then((saved) => { if (active && saved) setDraft({ ...DEFAULT, ...saved }); }).catch(() => setNotice('이전 초안을 불러오지 못했어요.')).finally(() => { if (active) setDraftReady(true); }); return () => { active = false; }; }, []);
  useEffect(() => { if (draftReady) writeRecord(KEY, draft).catch(() => setNotice('자동 저장에 실패했어요. 사진 크기를 줄여 주세요.')); }, [draft, draftReady]);
  useEffect(() => { fetchSelectableAlbums().then((response) => setSourceAlbums(response.albums || [])).catch(() => {}); }, []);
  useEffect(() => { setPreviewIndex((index) => Math.min(index, Math.max(0, (draft.pages || []).length - 1))); }, [draft.pages?.length]);
  const pages = draft.pages || [];
  const price = estimateIntegratedBook(pages.length, draft);
  const previewPage = pages[previewIndex] || pages[0];

  const addContent = (data) => {
    const item = makeItem(data.type, data);
    setDraft((d) => ({ ...d, items: [...d.items, item], pages: [...d.pages, ...paginateContentItem(item, id)] }));
    setNotice(`${item.title} 콘텐츠를 책에 추가했어요.`);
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
  const deletePage = (pageId) => setDraft((d) => {
    const target = d.pages.find((page) => page.id === pageId);
    const pages = d.pages.filter((page) => page.id !== pageId);
    return { ...d, pages, items: target && pages.some((page) => page.itemId === target.itemId) ? d.items : d.items.filter((item) => item.id !== target?.itemId) };
  });
  const loadSourceAlbum = async (projectId) => {
    setSourceAlbumId(projectId); setSourcePhotos([]); setSelectedSourcePhotos([]);
    if (!projectId) return;
    try { const result = await fetchAlbumProject(projectId); setSourcePhotos((result.photos || []).filter((photo) => photo.selection_status !== 'excluded')); }
    catch { setNotice('저장된 사진첩을 불러오지 못했어요. 로그인 상태를 확인해 주세요.'); }
  };
  const importSelectedAlbumPhotos = async () => {
    const selected = sourcePhotos.filter((photo) => selectedSourcePhotos.includes(photo.id));
    for (const photo of selected) {
      try {
        const blob = await (await fetch(photo.url)).blob();
        const image = await optimizedImage(blob);
        const item = makeItem('photo', { title: photo.title || photo.file_name || '가져온 사진', image, sourceId: photo.id });
        setDraft((d) => ({ ...d, items: [...d.items, item], pages: [...d.pages, ...paginateContentItem(item, id)] }));
      } catch { setNotice('사진첩에서 일부 사진을 복사하지 못했어요.'); }
    }
    setNotice(`${selected.length}장의 사진을 원본과 별도 복사본으로 가져왔어요.`);
  };

  const addPhotoFiles = async (files) => {
    for (const file of [...files]) {
      if (!file.type.startsWith('image/')) continue;
      const image = await optimizedImage(file);
      const item = makeItem('photo', { title: file.name.replace(/\.[^.]+$/, ''), image, fileName: file.name });
      setDraft((d) => ({ ...d, items: [...d.items, item], pages: [...d.pages, ...paginateContentItem(item, id)] }));
    }
  };
  const importCurrentAlbum = async () => {
    const source = albumDraft.snapshot();
    const selected = source.photos.filter((photo) => !source.selectedIds.length || source.selectedIds.includes(photo.id));
    if (!selected.length) { setNotice('이 기기에 가져올 사진첩 초안이 없어요.'); return; }
    for (const photo of selected) {
      try {
        const blob = photo.file || await (await fetch(photo.url)).blob();
        const image = await optimizedImage(blob);
        const item = makeItem('photo', { title: photo.name || '가져온 사진', image, sourceId: photo.id });
        setDraft((d) => ({ ...d, items: [...d.items, item], pages: [...d.pages, ...paginateContentItem(item, id)] }));
      } catch { setNotice('사진첩의 일부 사진을 복사하지 못했어요.'); }
    }
    setNotice(`${selected.length}장의 사진을 원본과 별도 복사본으로 가져왔어요.`);
  };
  const importLetters = async () => {
    try {
      let source = await readRecord('re-letter-book-draft');
      if (!source) { try { const saved = await fetchMemoryBackup('letter-book'); source = saved?.draft || saved; } catch { /* 이 기기에 저장된 초안만 가져온다 */ } }
      const letters = source?.letters || source?.book?.letters || [];
      if (!letters.length) { setNotice('이 기기에 가져올 서간집 초안이 없어요.'); return; }
      for (const letter of letters) {
        const attachments = (await Promise.all([... (letter.files || []), ...(letter.sides || []), ...(letter.relatedPhotos || [])].map(async (file) => {
          const value = typeof file === 'string' ? file : file?.data || file?.url || file?.src;
          if (typeof value !== 'string') return null;
          if (value.startsWith('data:image/')) return value;
          if (/^https?:\/\//i.test(value)) { try { return await optimizedImage(await (await fetch(value)).blob()); } catch { return null; } }
          return null;
        }))).filter(Boolean);
        addContent({ type: 'letter', title: letter.title || '가져온 편지', body: letter.text || letter.body || '', image: attachments[0] || '', attachments: attachments.slice(1), sourceId: letter.id });
      }
      setNotice(`${letters.length}통의 편지를 원본과 별도 복사본으로 가져왔어요.`);
    } catch { setNotice('서간집 초안을 읽지 못했어요.'); }
  };
  const importRecipes = async () => {
    let source;
    try { source = JSON.parse(localStorage.getItem('recipe-draft-v1') || 'null'); } catch { source = null; }
    const keys = [...new Set([...(source?.bookPick || []), ...(source?.book?.spreads || []).map((spread) => spread.recipe), ...(source?.savedBookDrafts || []).flatMap((book) => book.bookPick || [])].filter(Boolean))];
    if (!keys.length) { setNotice('이 기기에 가져올 레시피북 초안이 없어요.'); return; }
    for (const key of keys) {
      const edited = source?.recipeEdits?.[key] || {};
      const staticId = Number(String(key).replace(/^m/, ''));
      const original = RECIPE_EXAMPLES[staticId] || {};
      const sourceName = CHAPTERS.flatMap((chapter) => chapter.items).find((recipe) => recipe.id === staticId)?.name;
      const ingredients = edited.ingredients || (original.ingredients || []).map(([name, amount]) => ({ name, amount }));
      const steps = edited.steps || original.steps || [];
      const body = [edited.meta ?? original.meta, ...ingredients.map((item) => `${item.name || ''} ${item.amount || ''}`), ...steps].filter(Boolean).join('\n');
      const currentTitle = key === 'cur' ? source?.recipeName : null;
      const currentBody = key === 'cur' ? [source?.servings, source?.ingredientsNote || source?.writtenText, ...(source?.steps || []).map((step) => typeof step === 'string' ? step : step.t)].filter(Boolean).join('\n') : '';
      addContent({ type: 'recipe', title: edited.title || currentTitle || sourceName || String(key), body: currentBody || body || '레시피 내용을 확인해 주세요.', sourceId: String(key) });
    }
    setNotice(`${keys.length}개의 레시피를 복사해 가져왔어요.`);
  };
  const generateQr = async () => { try { setQrData(await QRCode.toDataURL(qrUrl, { margin: 1, width: 480 })); } catch { setNotice('올바른 QR 연결 주소를 입력해 주세요.'); } };
  const updateEntry = (patch) => setEntry((value) => ({ ...value, ...patch }));
  const canAddEntry = entry.title.trim() && (entry.type === 'photo' || entry.body.trim());
  const estimateText = useMemo(() => `${pages.length}쪽 · 예상 ${price.toLocaleString('ko-KR')}원 (기본 20쪽 포함)`, [pages.length, price]);

  const finish = () => {
    if (!draft.title.trim()) { setNotice('책 제목을 입력해 주세요.'); return; }
    if (pages.length < 20) { setNotice('현재 사진첩 기준에 맞춰 최소 20쪽을 구성해 주세요. 빈 페이지를 추가할 수 있어요.'); return; }
    const itemIndex = draft.items.map(({ body: _body, image: _image, attachments: _attachments, ...item }) => item);
    cart.add({ productType: 'integrated-book', title: draft.title.trim(), deliveryType: 'print', quantity: 1,
      cover: draft.cover, integratedBook: { version: 1, size: draft.size, paper: draft.paper, pages, items: itemIndex, pageCount: pages.length } });
  };

  return <main className="memory integrated-book"><header className="memory__header"><Link to="/" aria-label="뒤로 가기">‹</Link><h1>책 만들기</h1><span /></header><div className="memory__body">
    <p className="memory__eyebrow">ONE BOOK · MANY MEMORIES</p><h2>사진과 레시피, 편지를<br />한 권으로 엮어요</h2><p>콘텐츠를 추가하고 순서를 정한 뒤 전체 책을 미리 볼 수 있어요.</p>
    <section className="integrated-book__card"><label>책 제목<input maxLength="40" value={draft.title} onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))} placeholder="예: 우리 가족의 기록" /></label>
      <h3>콘텐츠 가져오기</h3><p>기존 수집·편집 화면을 사용한 뒤 돌아와 개별 콘텐츠를 가져올 수 있어요.</p><div className="integrated-book__source-actions"><Link to="/album/method">사진 모으기·편집</Link><Link to="/recipe/list">레시피 모으기·편집</Link><Link to="/make/letter-book">편지 모으기·편집</Link></div><div className="integrated-book__source-actions"><button type="button" onClick={importCurrentAlbum}>이 기기 사진첩 초안에서 가져오기</button><button type="button" onClick={importRecipes}>이 기기 레시피북에서 가져오기</button><button type="button" onClick={importLetters}>이 기기 서간집에서 가져오기</button></div>
      <div className="integrated-book__existing"><label>저장된 사진첩<select value={sourceAlbumId} onChange={(e) => loadSourceAlbum(e.target.value)}><option value="">사진첩 선택</option>{sourceAlbums.map((album) => <option key={album.id} value={album.id}>{album.title}</option>)}</select></label>
        {sourcePhotos.length > 0 && <><p>가져올 사진을 개별 선택해 주세요.</p><div className="integrated-book__source-grid">{sourcePhotos.map((photo) => <label key={photo.id}><input type="checkbox" checked={selectedSourcePhotos.includes(photo.id)} onChange={(event) => setSelectedSourcePhotos((list) => event.target.checked ? [...list, photo.id] : list.filter((value) => value !== photo.id))} /><img src={photo.url} alt={photo.title || photo.file_name || '사진'} /><span>{photo.title || photo.file_name || '사진'}</span></label>)}</div><button type="button" disabled={!selectedSourcePhotos.length} onClick={importSelectedAlbumPhotos}>선택 사진 복사하기</button></>}
      </div>
      <div className="integrated-book__entry"><label>새 콘텐츠 종류<select value={entry.type} onChange={(e) => updateEntry({ type: e.target.value })}><option value="photo">사진</option><option value="recipe">레시피</option><option value="letter">편지</option></select></label>
        {entry.type === 'photo' ? <label>사진 파일<input type="file" accept="image/*" multiple onChange={(e) => { addPhotoFiles(e.target.files); e.target.value = ''; }} /></label> : <><label>제목<input value={entry.title} onChange={(e) => updateEntry({ title: e.target.value })} /></label><label>{entry.type === 'recipe' ? '재료와 조리 방법' : '편지 내용'}<textarea rows="4" value={entry.body} onChange={(e) => updateEntry({ body: e.target.value })} /></label><button type="button" disabled={!canAddEntry} onClick={() => { addContent(entry); updateEntry({ title: '', body: '' }); }}>콘텐츠 추가</button></>}</div>
    </section>
    <section className="integrated-book__card"><div className="integrated-book__section-head"><h3>페이지 순서와 내용</h3><button type="button" onClick={addTextPage}>텍스트 페이지 추가</button></div>
      {pages.length === 0 ? <p>아직 콘텐츠가 없어요. 사진·레시피·편지를 추가해 주세요.</p> : <ol className="integrated-book__pages">{pages.map((page, index) => <li key={page.id}>
        <div className="integrated-book__page-top"><strong>{index + 1}쪽 · {({ photo: '사진', recipe: '레시피', letter: '편지', text: '텍스트', qr: 'QR 코드' })[page.type] || '콘텐츠'}</strong><span><button type="button" disabled={!index} onClick={() => movePage(index, -1)}>위로</button><button type="button" disabled={index === pages.length - 1} onClick={() => movePage(index, 1)}>아래로</button><button type="button" onClick={() => deletePage(page.id)}>삭제</button></span></div>
        {page.image && <img className="integrated-book__page-image" src={page.image} alt={page.title} />}
        {page.type === 'photo' && <label>사진 교체<input type="file" accept="image/*" onChange={async (event) => { const file = event.target.files?.[0]; if (!file) return; const image = await optimizedImage(file); changePage(page.id, { image }); setDraft((d) => ({ ...d, items: d.items.map((item) => item.id === page.itemId ? { ...item, image, fileName: file.name } : item) })); event.target.value = ''; }} /></label>}
        <label>페이지 제목<input value={page.title} onChange={(e) => changePage(page.id, { title: e.target.value })} /></label>
        {page.type !== 'photo' && <label>페이지 내용<textarea rows="3" value={page.body} onChange={(e) => changePage(page.id, { body: e.target.value })} /></label>}
        <div className="integrated-book__elements"><strong>페이지 요소</strong>{(page.elements || []).map((element, elementIndex) => <div key={element.id || elementIndex}>{element.type === 'qr' ? <img src={element.image} alt="QR 요소" /> : <textarea value={element.text} onChange={(e) => changePage(page.id, { elements: page.elements.map((x, i) => i === elementIndex ? { ...x, text: e.target.value } : x) })} />}<button type="button" onClick={() => changePage(page.id, { elements: page.elements.filter((_, i) => i !== elementIndex) })}>요소 삭제</button></div>)}
          <button type="button" onClick={() => changePage(page.id, { elements: [...(page.elements || []), { id: id(), type: 'text', text: '' }] })}>텍스트 상자 추가</button>
          <details><summary>QR 요소 추가</summary><label>연결 주소<input type="url" value={qrUrl} onChange={(e) => setQrUrl(e.target.value)} placeholder="https://..." /></label><button type="button" disabled={!qrUrl.startsWith('http')} onClick={async () => { try { const image = await QRCode.toDataURL(qrUrl, { margin: 1, width: 480 }); changePage(page.id, { elements: [...(page.elements || []), { id: id(), type: 'qr', image, url: qrUrl }] }); } catch { setNotice('올바른 QR 연결 주소를 입력해 주세요.'); } }}>현재 페이지에 QR 놓기</button></details>
        </div>
      </li>)}</ol>}
      <div className="integrated-book__source-actions"><button type="button" onClick={() => { const item = makeItem('text', { title: '빈 페이지', body: '' }); setDraft((d) => ({ ...d, items: [...d.items, item], pages: [...d.pages, ...paginateContentItem(item, id)] })); }}>빈 페이지 추가</button><button type="button" disabled={pages.length >= 20} onClick={fillMinimumPages}>20쪽 기준까지 빈 페이지 채우기</button></div>
    </section>
    <section className="integrated-book__card"><h3>독립 QR 페이지</h3><label>연결 주소<input type="url" value={qrUrl} onChange={(e) => setQrUrl(e.target.value)} placeholder="https://..." /></label><button type="button" disabled={!qrUrl.startsWith('http')} onClick={async () => { const data = await QRCode.toDataURL(qrUrl, { margin: 1, width: 480 }); setQrData(data); }}>QR 미리 만들기</button>{qrData && <div className="integrated-book__qr-add"><img src={qrData} alt="생성된 QR 코드" /><button type="button" onClick={addQrPage}>독립 페이지로 추가</button></div>}</section>
    <section className="integrated-book__card"><h3>책 설정</h3><div className="integrated-book__settings"><label>판형<select value={draft.size} onChange={(e) => setDraft((d) => ({ ...d, size: e.target.value }))}><option value="square_210">정사각형</option><option value="a5">A5</option><option value="b5">B5</option></select></label><label>표지<select value={draft.cover} onChange={(e) => setDraft((d) => ({ ...d, cover: e.target.value }))}><option value="hard">하드커버</option><option value="soft">소프트커버</option><option value="cloth">린넨</option></select></label><label>용지<select value={draft.paper} onChange={(e) => setDraft((d) => ({ ...d, paper: e.target.value }))}><option value="matte">무광</option><option value="gloss">유광</option><option value="cream">크림</option></select></label></div><p>{estimateText}</p></section>
    <section className="integrated-book__card"><h3>전체 미리보기</h3><p>{pages.length ? `${previewIndex + 1} / ${pages.length}쪽` : '콘텐츠를 추가하면 미리보기가 여기에 표시돼요.'}</p>{previewPage && <div className="integrated-book__preview">{previewPage.image && <img src={previewPage.image} alt={previewPage.title || '책 페이지'} />}<strong>{previewPage.title}</strong><p>{previewPage.body}</p>{(previewPage.elements || []).map((element) => element.type === 'qr' ? <img key={element.id} src={element.image} alt="페이지 QR 코드" /> : <p key={element.id}>{element.text || '텍스트 상자'}</p>)}</div>}{pages.length > 1 && <div className="integrated-book__thumbs">{pages.map((page, i) => <button key={page.id} type="button" className={i === previewIndex ? 'is-active' : ''} onClick={() => setPreviewIndex(i)} aria-label={`${i + 1}쪽 미리보기`}>{page.image ? <img src={page.image} alt="" /> : <span>{page.type === 'qr' ? 'QR' : page.title || i + 1}</span>}</button>)}</div>}</section>
    {notice && <p role="status" className="integrated-book__notice">{notice}</p>}{cart.error && <p role="alert">{cart.error}</p>}
    <button type="button" className="memory__primary integrated-book__submit" disabled={cart.pending || pages.length < 20} onClick={finish}>{cart.pending ? '장바구니에 담는 중…' : '통합 책 장바구니 담기'}</button>
    <p className="integrated-book__fine">자동 저장 중 · 이 기기의 브라우저에 저장돼요. 견적과 인쇄 규격은 실제 제작 조건을 확인해야 합니다.</p>
  </div></main>;
}
