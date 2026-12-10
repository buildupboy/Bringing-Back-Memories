import { useState } from 'react';
import { readFile } from './draft.js';
import ImageCrop from './ImageCrop.jsx';
import OcrStatus from './OcrStatus.jsx';
import { imagePlacement, imagePosition, imageScale } from './printLayout.js';
import LetterPaperPicker from './LetterPaperPicker.jsx';
import HandwritingSamples from './HandwritingSamples.jsx';
import HandwritingLineMvp, { HandwritingColabExperiment } from './HandwritingLineMvp.jsx';
import HandwritingLetter from './HandwritingLetter.jsx';
import HandwrittenText from './HandwrittenText.jsx';
import { handwritingCoverageForText } from './handwritingText.js';
import './LetterCollection.css';

export default function LetterCollection({ book, setBook, onPreview, initialSelectedId, stage, setStage, onReturnPreview }) {
  const [selected, setSelected] = useState(() => book.letters.some(item => item.id === initialSelectedId) ? initialSelectedId : book.letters[0]?.id || null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [crop, setCrop] = useState(false);
  const items = book.letters;
  const index = items.findIndex(item => item.id === selected);
  const item = items[index];
  const update = patch => setBook(previous => ({ ...previous, letters: previous.letters.map(entry => entry.id === selected ? { ...entry, ...patch } : entry) }));
  const applyHandwritingImage = (file, request) => {
    const entry = { id: crypto.randomUUID(), type: '일반 사진', method: '사진', title: request.source === 'ai-generated' ? 'AI 생성 손글씨 이미지' : '가져온 손글씨 이미지', author: '', recipient: '', date: '', text: '', storyBefore: '', storyAfter: '', files: [file], sides: [], inclusion: '원본만', font: '기본', relatedPhotos: [], status: '직접 입력', handwritingLine: { targetText: request.targetText, requestId: request.requestId, source: request.source || 'user-imported' } };
    setBook(previous => { const list = [...previous.letters]; const at = list.findIndex(value => value.id === selected); list.splice(at + 1, 0, entry); return { ...previous, letters: list }; });
    setSelected(entry.id);
  };
  const applyHandwritingPages = (files, request) => {
    const entries = files.map((file, i) => ({ id: crypto.randomUUID(), type: '일반 사진', method: '사진', title: `AI 생성 손글씨 이미지 ${i + 1}`, author: '', recipient: '', date: '', text: '', storyBefore: '', storyAfter: '', files: [file], sides: [], inclusion: '원본만', font: '기본', relatedPhotos: [], status: '직접 입력', handwritingLine: { targetText: request.targetText, source: 'ai-generated' } }));
    setBook(previous => { const list = [...previous.letters]; const at = list.findIndex(value => value.id === selected); list.splice(at + 1, 0, ...entries); return { ...previous, letters: list }; });
    if (entries[0]) setSelected(entries[0].id);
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
  function validateText() {
    const missing = items.find(entry => entry.inclusion !== '원본만' && !entry.text?.trim());
    if (!missing) { setError(''); return true; }
    setSelected(missing.id);
    setError(`“${missing.title || '제목 없는 항목'}”의 글 내용을 입력해 주세요. 사진이 있다면 원본만을 선택해도 돼요.`);
    return false;
  }
  return <div className="letter-collection">
    <nav className="letter-collection__progress" aria-label="서간집 제작 단계">{['모으기', '정리하기', '꾸미기', '완성'].map((name, i) => <span key={name} className={i === (stage === 'collect' ? 0 : 1) ? 'is-current' : ''} aria-current={i === (stage === 'collect' ? 0 : 1) ? 'step' : undefined}><i>{String(i + 1).padStart(2, '0')}</i>{name}</span>)}</nav>
    <div className="letter-collection__intro"><p className="memory__eyebrow">{stage === 'collect' ? '01 / LETTERS' : stage === 'edit' ? '02 / EDIT' : '02 / YOUR STORY'}</p><h2>{stage === 'collect' ? '소중한 편지부터\n모아볼까요?' : stage === 'edit' ? '한 장씩, 천천히\n정리해요' : '편지 사이에\n이야기를 더해요'}</h2><p>{stage === 'collect' ? '손편지와 메시지를 모아 한 권의 책으로 만들어요.' : stage === 'edit' ? '편지를 고르고 책에 담을 모습을 선택해 주세요.' : '사진과 글을 더해 그날의 기억을 함께 남겨 보세요.'}</p></div>
    {stage === 'collect' && <div className="letter-collection__note"><span aria-hidden="true">✳</span><p><strong>사진이 없어도 괜찮아요</strong><br />직접 글을 써서 시작할 수도 있어요.</p></div>}
    {stage !== 'edit' && <><label className="memory__secondary letter-collection__upload">{stage === 'collect' ? '사진에서 선택' : '선택한 항목 뒤에 사진 추가'}<input type="file" accept="image/*" multiple disabled={busy} onChange={upload} /></label>
    {stage === 'collect' && <label className="memory__secondary letter-collection__upload">카메라로 촬영<input type="file" accept="image/*" capture="environment" disabled={busy} onChange={upload} /></label>}</>}
    {stage === 'collect' && <button type="button" className="memory__secondary" onClick={() => addText(true)}>직접 글 쓰기</button>}
    {item && stage !== 'collect' && <section className="memory__card letter-collection__editor"><div className="letter-collection__editor-heading"><div><span>YOUR LETTER</span><h3>선택한 편지</h3></div><p>{String(index + 1).padStart(2, '0')} <span>/ {String(items.length).padStart(2, '0')}</span></p></div>
      {item.files?.[0] && <img className="letter-collection__image" src={item.files[0].data} alt={`${index + 1}번째 사진`} />}
      {item.files?.[0] && item.inclusion !== '텍스트만' && <details className="letter-collection__details"><summary>책 속 사진 크기와 위치</summary><div className="letter-collection__size"><label className="memory__field">사진 크기 · {imageScale(item.imageScale)}%<input type="range" min="40" max="100" step="5" value={imageScale(item.imageScale)} onChange={event => update({ imageScale: Number(event.target.value) })} /></label><label className="letter-collection__auto"><input type="checkbox" checked={item.imageAuto !== false} onChange={event => update({ imageAuto: event.target.checked, imageX: 50, imageY: 50 })} /> 가운데 자동 배치</label>{item.imageAuto === false && <><label className="memory__field">가로 위치<input type="range" min="0" max="100" step="1" value={imagePosition(item.imageX)} onChange={event => update({ imageX: Number(event.target.value) })} /></label><label className="memory__field">세로 위치<input type="range" min="0" max="100" step="1" value={imagePosition(item.imageY)} onChange={event => update({ imageY: Number(event.target.value) })} /></label><p>사진 크기를 줄이면 페이지 안에서 이동할 공간이 생겨요.</p></>}<div className="letter-collection__sheet"><div className="letter-collection__safe"><img src={item.files[0].data} alt="책 페이지 안의 사진 배치 미리보기" style={imagePlacement(item.imageScale, item.imageX, item.imageY)} /></div></div></div></details>}
      <label className="memory__field">제목<input value={item.title || ''} onChange={event => update({ title: event.target.value })} /></label>
      {item.files?.length > 0 && <><p className="letter-collection__section-label">{item.type === '일반 사진' ? '일반 사진' : '책에 어떻게 담을까요?'}</p>{item.type !== '일반 사진' && <div className="memory__choices letter-collection__inclusion">{[['원본만', '원본 그대로'], ['원본 + 정리본', '사진과 글 함께'], ['텍스트만', '읽기 편한 글']].map(([value, hint]) => <button key={value} type="button" className="memory__choice" aria-pressed={item.inclusion === value} onClick={() => update({ inclusion: value })}><strong>{value === '원본 + 정리본' ? '원본과 정리본' : value}</strong><small>{hint}</small></button>)}</div>}<details className="letter-collection__details"><summary>사진 설정</summary><div className="letter-collection__photo-actions"><button type="button" className="memory__secondary" onClick={() => update(item.type === '일반 사진' ? { type: '손편지', inclusion: '원본만' } : { type: '일반 사진', inclusion: '원본만' })}>{item.type === '일반 사진' ? '편지로 바꾸기' : '일반 사진으로 바꾸기'}</button><button type="button" className="memory__secondary" onClick={() => setCrop(!crop)}>사진 영역·밝기 조절</button>{crop && <ImageCrop key={item.id} file={item.files[0]} onCancel={() => setCrop(false)} onApply={file => { update({ files: [file, ...item.files.slice(1)] }); setCrop(false); }} />}</div></details>{item.type !== '일반 사진' && item.inclusion !== '원본만' && <OcrStatus key={item.id} files={item.files} onApply={text => { if (item.text?.trim() && !window.confirm('현재 글을 인식 결과로 바꿀까요?')) return; update({ text }); }} />}</>}
      {item.inclusion !== '원본만' && <label className="memory__field">글 내용<textarea value={item.text || ''} onChange={event => update({ text: event.target.value })} placeholder="글자를 직접 쓰거나 인식 결과를 적용해 주세요" /></label>}
      <details className="letter-collection__details"><summary>AI 손글씨 재현</summary><HandwritingLineMvp key={item.id} initialFile={item.files?.[0]} onApply={applyHandwritingImage} /></details>
      <details className="letter-collection__details"><summary>여러 줄 손글씨 편지</summary><HandwritingLetter key={item.id} draft={item.handwritingLetterDraft} onChange={handwritingLetterDraft => update({ handwritingLetterDraft })} onApply={applyHandwritingPages} /></details>
      {import.meta.env.DEV && import.meta.env.VITE_SHOW_HANDWRITING_LABS === 'true' && <details className="letter-collection__details"><summary>고급 실험 · Colab 요청과 결과 가져오기</summary><HandwritingColabExperiment key={item.id} initialFile={item.files?.[0]} onApply={applyHandwritingImage} /></details>}
      {item.inclusion !== '원본만' && <details className="letter-collection__details"><summary>고급 손글씨 도구 · 글자별 추출 및 DM-Font</summary><HandwritingSamples key={item.id} letterText={item.text || ''} onUseText={text => update({ text })} onApply={handwriting => update({ handwriting })} />{item.handwriting && <><p>적용한 샘플: {item.handwriting.name}</p><div className="memory__pre"><HandwrittenText text={item.text || '여기에 편지 내용이 표시돼요.'} glyphs={item.handwriting.glyphs} highlightMissing /></div><p>밑줄 친 글자는 저장되지 않아 기본 글씨로 표시돼요: {handwritingCoverageForText(item.text || '', item.handwriting.glyphs).missing.join(' ') || '없음'}</p><button type="button" className="memory__secondary" onClick={() => update({ handwriting: null })}>손글씨 적용 해제</button></>}</details>}
      {item.inclusion !== '원본만' && <details className="letter-collection__details"><summary>이 편지의 편지지 변경</summary><LetterPaperPicker book={book} letter={item} setBook={setBook} /></details>}<div className="memory__row"><button type="button" disabled={index <= 0} onClick={() => move(-1)}>앞으로</button><button type="button" disabled={index === items.length - 1} onClick={() => move(1)}>뒤로</button><button type="button" onClick={() => { if (!window.confirm('이 항목을 초안에서 삭제할까요?')) return; setBook(previous => ({ ...previous, letters: previous.letters.filter(value => value.id !== selected) })); setSelected(items[index + 1]?.id || items[index - 1]?.id || null); setCrop(false); }}>삭제</button></div>
    </section>}
    {items.length > 0 && <div className="letter-collection__strip" aria-label="담은 항목">{items.map((entry, i) => <button type="button" key={entry.id} aria-pressed={selected === entry.id} onClick={() => { setSelected(entry.id); setCrop(false); }}><span>{i + 1}</span>{entry.files?.[0] ? <img src={entry.files[0].data} alt="" /> : <span className="letter-collection__text-thumb">글</span>}<small>{entry.title || '제목 없음'}</small></button>)}</div>}
    {stage === 'edit' && <button type="button" className="memory__secondary" onClick={() => setStage('collect')}>사진 더 추가하기</button>}
    {stage === 'extras' && <><button type="button" className="memory__secondary" onClick={() => addText()}>＋ 선택한 항목 뒤에 이야기 추가</button><button type="button" className="memory__secondary" onClick={() => setStage('edit')}>편지 정리로 돌아가기</button></>}
    {onReturnPreview && stage === 'edit' && <button type="button" className="memory__secondary" onClick={() => { if (validateText()) onReturnPreview(); }}>미리보기로 돌아가기</button>}
    {error && <p role="alert" className="memory__error">{error}</p>}
    <button type="button" className="memory__primary" disabled={!items.length || busy} onClick={() => { if (stage !== 'collect' && !validateText()) return; setError(''); if (stage === 'collect') setStage('edit'); else if (stage === 'edit') setStage('extras'); else onPreview(); }}>{stage === 'collect' ? '편지 정리하기' : stage === 'edit' ? '사진과 이야기 더하기' : '서간집 꾸미고 미리보기'}</button>
  </div>;
}
