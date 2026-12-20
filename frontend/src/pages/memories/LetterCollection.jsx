import { useEffect, useState } from 'react';
import { readFile } from './draft.js';
import ImageCrop from './ImageCrop.jsx';
import OcrStatus from './OcrStatus.jsx';
import { imagePlacement, imagePosition, imageScale } from './printLayout.js';
import HandwritingLetter from './HandwritingLetter.jsx';
import LetterQrPicker from './LetterQrPicker.jsx';
import { isLocalQrUrl } from './letterQr.js';
import { insertHandwrittenPages } from './letterCollectionFlow.js';
import LetterGatherPanel from './LetterGatherPanel.jsx';
import './LetterCollection.css';

export default function LetterCollection({ book, setBook, onPreview, initialSelectedId, stage, setStage, onReturnPreview, draftGuard, signedIn = false, primaryLabel }) {
  const [selected, setSelected] = useState(() => book.letters.some(item => item.id === initialSelectedId) ? initialSelectedId : book.letters[0]?.id || null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [crop, setCrop] = useState(false);
  const [collectMode, setCollectMode] = useState(null);
  const [newHandwriting, setNewHandwriting] = useState(null);
  const [openCreatorId, setOpenCreatorId] = useState(null);
  useEffect(() => {
    const dirty = Boolean(newHandwriting && (newHandwriting.text || newHandwriting.reference || newHandwriting.lines?.length));
    if (draftGuard) draftGuard.current = () => !dirty || window.confirm('작성 중인 손글씨 편지를 취소할까요?');
    const warn = event => { if (dirty) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => { if (draftGuard) draftGuard.current = null; window.removeEventListener('beforeunload', warn); };
  }, [newHandwriting, draftGuard]);
  const items = book.letters;
  const index = items.findIndex(item => item.id === selected);
  const item = items[index];
  const update = patch => setBook(previous => ({ ...previous, letters: previous.letters.map(entry => entry.id === selected ? { ...entry, ...patch } : entry) }));
  const applyHandwritingPages = (files, request) => {
    if (!files.length) return;
    const result = insertHandwrittenPages(items, selected, files, request);
    setBook(previous => ({ ...previous, letters: insertHandwrittenPages(previous.letters, selected, files, request).letters }));
    setSelected(result.selectedId);
  };
  const move = direction => setBook(previous => { const list = [...previous.letters]; const from = list.findIndex(entry => entry.id === selected); const to = from + direction; if (from < 0 || to < 0 || to >= list.length) return previous; [list[from], list[to]] = [list[to], list[from]]; return { ...previous, letters: list }; });
  async function upload(event) {
    const input = event.target, files = Array.from(input.files); input.value = '';
    if (!files.length) return;
    if (files.some(file => !file.type.startsWith('image/'))) return setError('이미지 파일을 선택해 주세요.');
    setBusy(true); setError('');
    try {
      const loaded = await Promise.all(files.map(file => readFile(file)));
      const added = loaded.map((file, i) => ({ id: crypto.randomUUID(), type: stage === 'extras' ? '일반 사진' : '손편지', method: '사진', title: `${stage === 'extras' ? '사진' : '편지'} ${items.length + i + 1}`, author: '', recipient: '', date: '', text: '', storyBefore: '', storyAfter: '', files: [file], sides: [], inclusion: '원본만', font: '기본', relatedPhotos: [], status: '직접 입력' }));
      const ordered = [...items];
      ordered.splice(stage === 'extras' && index >= 0 ? index + 1 : ordered.length, 0, ...added);
      const next = { ...book, letters: ordered };
      setBook(next); setSelected(added[0].id); setCrop(false);
    } catch { setError('사진을 불러오지 못했어요. 다시 선택해 주세요.'); }
    finally { setBusy(false); }
  }
  function addText(isLetter = false) {
    const entry = { id: crypto.randomUUID(), type: isLetter ? '손편지' : '이야기', method: '직접 작성', title: isLetter ? '새 편지' : '새 이야기', author: '', recipient: '', date: '', text: '', storyBefore: '', storyAfter: '', files: [], sides: [], inclusion: '텍스트만', font: '기본', relatedPhotos: [], status: '직접 입력' };
    setBook(previous => { const list = [...previous.letters]; const at = list.findIndex(value => value.id === selected); list.splice(at < 0 ? list.length : at + 1, 0, entry); return { ...previous, letters: list }; });
    setSelected(entry.id); setCrop(false); setError(''); if (isLetter) setStage('edit');
  }
  function addQr(qr, title) {
    const entry = { id: crypto.randomUUID(), type: 'QR', method: '사진첩', title, text: '', files: [], sides: [], inclusion: '원본만', qr };
    setBook(previous => { const list = [...previous.letters]; const at = list.findIndex(value => value.id === selected); list.splice(at < 0 ? list.length : at + 1, 0, entry); return { ...previous, letters: list }; });
    setSelected(entry.id); setError(''); setStage('edit');
  }
  function validateText() {
    const missing = items.find(entry => entry.inclusion !== '원본만' && !entry.text?.trim());
    if (!missing) { setError(''); return true; }
    setSelected(missing.id);
    setError(`“${missing.title || '제목 없는 항목'}”의 글 내용을 입력해 주세요. 사진이 있다면 원본만을 선택해도 돼요.`);
    return false;
  }
  return <div className="letter-collection">
    <nav className="letter-collection__progress" aria-label="서간집 제작 단계">{['모아요', '정리해요', '꾸며요', '완성해요'].map((name, i) => <span key={name} className={i === (stage === 'collect' ? 0 : 1) ? 'is-current' : ''} aria-current={i === (stage === 'collect' ? 0 : 1) ? 'step' : undefined}><i>{String(i + 1).padStart(2, '0')}</i>{name}</span>)}</nav>
    <div className="letter-collection__intro"><p className="memory__eyebrow">{stage === 'collect' ? '01 / LETTERS' : stage === 'edit' ? '02 / EDIT' : '02 / YOUR STORY'}</p><h2>{stage === 'collect' ? '소중한 편지부터\n모아볼까요?' : stage === 'edit' ? '한 장씩, 천천히\n정리해요' : '편지 사이에\n이야기를 더해요'}</h2><p>{stage === 'collect' ? '손편지와 메시지를 모아 한 권의 책으로 만들어요.' : stage === 'edit' ? '편지를 고르고 책에 담을 모습을 선택해 주세요.' : '사진과 글을 더해 그날의 기억을 함께 남겨 보세요.'}</p></div>
    {stage === 'collect' && !newHandwriting && <LetterGatherPanel book={book} setBook={setBook} signedIn={signedIn} onImported={id => setSelected(id)} />}
    {stage === 'collect' && !newHandwriting && <div className="letter-collection__start" aria-label="편지 시작 방법"><button type="button" className="letter-collection__start-choice" aria-pressed={collectMode === 'photo'} onClick={() => setCollectMode('photo')}><strong>기존 편지 담기</strong><span>손편지 사진이나 메시지 캡처를 원본 그대로 담아요.</span></button><button type="button" className="letter-collection__start-choice" onClick={() => addText(true)}><strong>새로운 편지 쓰기</strong><span>직접 쓰거나 붙여넣은 글을 편지로 담아요.</span></button><button type="button" className="letter-collection__start-choice" onClick={() => { setCollectMode(null); setNewHandwriting({}); }}><strong>특별한 손글씨 편지 만들기</strong><span>참고할 손글씨와 편지 내용을 골라 만들어요.</span></button></div>}
    {stage === 'collect' && newHandwriting && <><HandwritingLetter draft={newHandwriting} referenceOptions={items.filter(entry => entry.files?.[0]).map(entry => ({ id: entry.id, label: entry.title, file: entry.files[0] }))} onChange={setNewHandwriting} onApply={(files, request) => { const id = crypto.randomUUID(); const entry = { id, type: '손편지', method: '직접 작성', title: '새 편지', author: '', recipient: '', date: '', text: request.targetText, storyBefore: '', storyAfter: '', files: [], sides: [], inclusion: '텍스트만', font: '기본', relatedPhotos: [], status: '직접 입력', handwritingLetterDraft: newHandwriting }; setBook(previous => ({ ...previous, letters: [...previous.letters, insertHandwrittenPages([entry], id, files, request).letters[0]] })); setSelected(id); setNewHandwriting(null); setStage('edit'); }} /><button type="button" className="memory__secondary" onClick={() => { if ((newHandwriting.text || newHandwriting.reference || newHandwriting.lines?.length) && !window.confirm('작성 중인 손글씨 편지를 취소할까요?')) return; setNewHandwriting(null); }}>만들기 취소</button></>}
    {((stage === 'collect' && collectMode === 'photo') || stage === 'extras') && <><label className="memory__secondary letter-collection__upload">{stage === 'collect' ? '사진에서 선택' : '선택한 항목 뒤에 사진 추가'}<input type="file" accept="image/*" multiple disabled={busy} onChange={upload} /></label>
    {stage === 'collect' && <label className="memory__secondary letter-collection__upload">카메라로 촬영<input type="file" accept="image/*" capture="environment" disabled={busy} onChange={upload} /></label>}</>}
    {item && stage !== 'collect' && <section className="memory__card letter-collection__editor"><div className="letter-collection__editor-heading"><div><span>YOUR LETTER</span><h3>선택한 편지</h3></div><p>{String(index + 1).padStart(2, '0')} <span>/ {String(items.length).padStart(2, '0')}</span></p></div>
      {item.files?.[0] && <img className="letter-collection__image" src={item.files[0].data} alt={`${index + 1}번째 사진`} />}
      {item.files?.[0] && item.inclusion !== '텍스트만' && <details className="letter-collection__details"><summary>책 속 사진 크기와 위치</summary><div className="letter-collection__size"><label className="memory__field">사진 크기 · {imageScale(item.imageScale)}%<input type="range" min="40" max="100" step="5" value={imageScale(item.imageScale)} onChange={event => update({ imageScale: Number(event.target.value) })} /></label><label className="letter-collection__auto"><input type="checkbox" checked={item.imageAuto !== false} onChange={event => update({ imageAuto: event.target.checked, imageX: 50, imageY: 50 })} /> 가운데 자동 배치</label>{item.imageAuto === false && <><label className="memory__field">가로 위치<input type="range" min="0" max="100" step="1" value={imagePosition(item.imageX)} onChange={event => update({ imageX: Number(event.target.value) })} /></label><label className="memory__field">세로 위치<input type="range" min="0" max="100" step="1" value={imagePosition(item.imageY)} onChange={event => update({ imageY: Number(event.target.value) })} /></label><p>사진 크기를 줄이면 페이지 안에서 이동할 공간이 생겨요.</p></>}<div className="letter-collection__sheet"><div className="letter-collection__safe"><img src={item.files[0].data} alt="책 페이지 안의 사진 배치 미리보기" style={imagePlacement(item.imageScale, item.imageX, item.imageY)} /></div></div></div></details>}
      <label className="memory__field">제목<input value={item.title || ''} onChange={event => update({ title: event.target.value })} /></label>
      {item.qr && <div className="letter-qr"><img src={item.qr.data} alt={`${item.title} QR 코드`} /><p>{item.qr.kind === 'voice' ? '목소리' : '동영상'} · 사진첩에 저장된 추억</p><a href={item.qr.url} target="_blank" rel="noreferrer">재생 화면 열기</a>{isLocalQrUrl(item.qr.url) && <p role="alert">이 QR은 현재 기기의 주소를 사용해 인쇄할 수 없어요. 실제 서비스 주소에서 다시 추가해 주세요.</p>}</div>}
      {item.files?.length > 0 && <><p className="letter-collection__section-label">{item.type === '일반 사진' ? '일반 사진' : '책에 어떻게 담을까요?'}</p>{item.type !== '일반 사진' && <div className="memory__choices letter-collection__inclusion">{[['원본만', '원본 그대로'], ['원본 + 정리본', '사진과 글 함께'], ['텍스트만', '읽기 편한 글']].map(([value, hint]) => <button key={value} type="button" className="memory__choice" aria-pressed={item.inclusion === value} onClick={() => update({ inclusion: value })}><strong>{value === '원본 + 정리본' ? '원본과 정리본' : value}</strong><small>{hint}</small></button>)}</div>}<details className="letter-collection__details"><summary>사진 설정</summary><div className="letter-collection__photo-actions"><button type="button" className="memory__secondary" onClick={() => update(item.type === '일반 사진' ? { type: '손편지', inclusion: '원본만' } : { type: '일반 사진', inclusion: '원본만' })}>{item.type === '일반 사진' ? '편지로 바꾸기' : '일반 사진으로 바꾸기'}</button><button type="button" className="memory__secondary" onClick={() => setCrop(!crop)}>사진 영역·밝기 조절</button>{crop && <ImageCrop key={item.id} file={item.files[0]} onCancel={() => setCrop(false)} onApply={file => { update({ files: [file, ...item.files.slice(1)] }); setCrop(false); }} />}</div></details>{item.type !== '일반 사진' && item.inclusion !== '원본만' && <OcrStatus key={item.id} files={item.files} onApply={text => { if (item.text?.trim() && !window.confirm('현재 글을 인식 결과로 바꿀까요?')) return; update({ text }); }} />}</>}
      {item.inclusion !== '원본만' && <label className="memory__field">글 내용<textarea value={item.text || ''} onChange={event => update({ text: event.target.value })} placeholder="글자를 직접 쓰거나 인식 결과를 적용해 주세요" /></label>}
      {!item.qr && <details key={item.id} open={openCreatorId === item.id} className="letter-collection__details letter-collection__create" onToggle={event => setOpenCreatorId(event.currentTarget.open ? item.id : null)}><summary>손글씨로 만들기</summary>{openCreatorId === item.id && <HandwritingLetter key={item.id} draft={item.handwritingLetterDraft} initialText={item.method === '직접 작성' ? item.text || '' : ''} initialReference={item.handwritingLine ? null : item.files?.[0]} referenceOptions={items.filter(entry => entry.files?.[0] && !entry.handwritingLine).map((entry, i) => ({ id: entry.id, label: entry.title || `사진 ${i + 1}`, file: entry.files[0] }))} onChange={handwritingLetterDraft => update({ handwritingLetterDraft })} onApply={applyHandwritingPages} />}</details>}
      {item.handwritingPages?.length > 0 && <p>손글씨 결과 {item.handwritingPages.length}쪽이 적용되어 있어요. 원본은 보관돼요. <button type="button" onClick={() => { if (window.confirm('손글씨 결과 적용을 해제할까요? 원본은 유지돼요.')) update({ handwritingPages: null }); }}>원본으로 보기</button></p>}
      {item.handwritingPages?.some(file => !file.transparentData) && <p>이전에 만든 손글씨는 배경이 이미지에 포함되어 있어요. 저장된 생성 결과가 있다면 ‘손글씨로 만들기’에서 미리보기를 갱신하고 다시 적용하면 편지지를 바꿀 수 있어요.</p>}
      {item.handwriting && <button type="button" className="memory__secondary" onClick={() => update({ handwriting: null })}>기존 손글씨 적용 해제</button>}
      <div className="memory__row"><button type="button" disabled={index <= 0} onClick={() => move(-1)}>앞으로</button><button type="button" disabled={index === items.length - 1} onClick={() => move(1)}>뒤로</button><button type="button" onClick={() => { if (!window.confirm('이 항목을 초안에서 삭제할까요?')) return; setBook(previous => ({ ...previous, letters: previous.letters.filter(value => value.id !== selected) })); setSelected(items[index + 1]?.id || items[index - 1]?.id || null); setCrop(false); }}>삭제</button></div>
    </section>}
    {items.length > 0 && <div className="letter-collection__strip" aria-label="담은 항목">{items.map((entry, i) => <button type="button" key={entry.id} aria-pressed={selected === entry.id} onClick={() => { setSelected(entry.id); setCrop(false); }}><span>{i + 1}</span>{entry.qr?.data ? <img src={entry.qr.data} alt="" /> : entry.files?.[0] ? <img src={entry.files[0].data} alt="" /> : <span className="letter-collection__text-thumb">글</span>}<small>{entry.title || '제목 없음'}</small></button>)}</div>}
    {stage === 'edit' && <><button type="button" className="memory__secondary" onClick={() => setStage('collect')}>편지 더 추가하기</button><button type="button" className="memory__secondary" onClick={() => setStage('extras')}>사진·이야기·QR 더하기</button></>}
    {stage === 'extras' && <><button type="button" className="memory__secondary" onClick={() => addText()}>＋ 선택한 항목 뒤에 이야기 추가</button><LetterQrPicker onAdd={addQr} /><button type="button" className="memory__secondary" onClick={() => setStage('edit')}>편지 정리로 돌아가기</button></>}
    {onReturnPreview && stage === 'edit' && <button type="button" className="memory__secondary" onClick={() => { if (validateText()) onReturnPreview(); }}>미리보기로 돌아가기</button>}
    {error && <p role="alert" className="memory__error">{error}</p>}
    {!newHandwriting && <button type="button" className="memory__primary" disabled={!items.length || busy} onClick={() => { if (stage !== 'collect' && !validateText()) return; setError(''); if (stage === 'collect') setStage('edit'); else onPreview(); }}>{primaryLabel || (stage === 'collect' ? '편지 정리하기' : stage === 'edit' ? '서간집 꾸미기' : '서간집 꾸미고 미리보기')}</button>}
  </div>;
}
