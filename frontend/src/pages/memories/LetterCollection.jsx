import { useState } from 'react';
import { readFile } from './draft.js';
import ImageCrop from './ImageCrop.jsx';
import OcrStatus from './OcrStatus.jsx';
import { imagePlacement, imagePosition, imageScale } from './printLayout.js';
import LetterPaperPicker from './LetterPaperPicker.jsx';
import HandwritingSamples from './HandwritingSamples.jsx';
import HandwrittenText from './HandwrittenText.jsx';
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
  return <div className="letter-collection">
    <p className="memory__eyebrow">{stage === 'collect' ? '1 / 4 · 편지 모으기' : stage === 'edit' ? '2 / 4 · 편지 정리' : '3 / 4 · 사진과 이야기'}</p><h2>{stage === 'collect' ? '편지를 모아 주세요' : stage === 'edit' ? '편지를 한 장씩 정리해요' : '사진과 이야기를 더해요'}</h2><p>{stage === 'collect' ? '손편지 사진과 메시지 캡처를 한 번에 선택할 수 있어요.' : stage === 'edit' ? '아래에서 편지를 고르고 어떻게 담을지 선택해 주세요.' : '항목을 선택한 뒤 사진이나 글을 추가하고 순서를 정해요.'}</p>
    {stage !== 'edit' && <><label className="memory__secondary letter-collection__upload">{stage === 'collect' ? '사진에서 선택' : '선택한 항목 뒤에 사진 추가'}<input type="file" accept="image/*" multiple disabled={busy} onChange={upload} /></label>
    {stage === 'collect' && <label className="memory__secondary letter-collection__upload">카메라로 촬영<input type="file" accept="image/*" capture="environment" disabled={busy} onChange={upload} /></label>}</>}
    {stage === 'collect' && <button type="button" className="memory__secondary" onClick={() => addText(true)}>직접 글 쓰기</button>}
    {error && <p role="alert" className="memory__error">{error}</p>}
    {item && stage !== 'collect' && <section className="memory__card letter-collection__editor"><p className="memory__eyebrow">{index + 1} / {items.length}</p>
      {item.files?.[0] && <img className="letter-collection__image" src={item.files[0].data} alt={`${index + 1}번째 사진`} />}
      {item.files?.[0] && item.inclusion !== '텍스트만' && <details className="letter-collection__details"><summary>책 속 사진 크기와 위치</summary><div className="letter-collection__size"><label className="memory__field">사진 크기 · {imageScale(item.imageScale)}%<input type="range" min="40" max="100" step="5" value={imageScale(item.imageScale)} onChange={event => update({ imageScale: Number(event.target.value) })} /></label><label className="letter-collection__auto"><input type="checkbox" checked={item.imageAuto !== false} onChange={event => update({ imageAuto: event.target.checked, imageX: 50, imageY: 50 })} /> 가운데 자동 배치</label>{item.imageAuto === false && <><label className="memory__field">가로 위치<input type="range" min="0" max="100" step="1" value={imagePosition(item.imageX)} onChange={event => update({ imageX: Number(event.target.value) })} /></label><label className="memory__field">세로 위치<input type="range" min="0" max="100" step="1" value={imagePosition(item.imageY)} onChange={event => update({ imageY: Number(event.target.value) })} /></label><p>사진 크기를 줄이면 페이지 안에서 이동할 공간이 생겨요.</p></>}<div className="letter-collection__sheet"><div className="letter-collection__safe"><img src={item.files[0].data} alt="책 페이지 안의 사진 배치 미리보기" style={imagePlacement(item.imageScale, item.imageX, item.imageY)} /></div></div></div></details>}
      <label className="memory__field">제목<input value={item.title || ''} onChange={event => update({ title: event.target.value })} /></label>
      {item.files?.length > 0 && <><p>{item.type === '일반 사진' ? '일반 사진' : '편지 또는 메시지'}</p>{item.type !== '일반 사진' && <div className="memory__choices"><button type="button" className="memory__choice" aria-pressed={item.inclusion === '원본만'} onClick={() => update({ inclusion: '원본만' })}>원본만</button><button type="button" className="memory__choice" aria-pressed={item.inclusion === '원본 + 정리본'} onClick={() => update({ inclusion: '원본 + 정리본' })}>원본과 정리본</button><button type="button" className="memory__choice" aria-pressed={item.inclusion === '텍스트만'} onClick={() => update({ inclusion: '텍스트만' })}>텍스트만</button></div>}<button type="button" className="memory__secondary" onClick={() => update(item.type === '일반 사진' ? { type: '손편지', inclusion: '원본만' } : { type: '일반 사진', inclusion: '원본만' })}>{item.type === '일반 사진' ? '편지로 바꾸기' : '일반 사진으로 바꾸기'}</button><button type="button" className="memory__secondary" onClick={() => setCrop(!crop)}>사진 영역·밝기 조절</button>{crop && <ImageCrop key={item.id} file={item.files[0]} onCancel={() => setCrop(false)} onApply={file => { update({ files: [file, ...item.files.slice(1)] }); setCrop(false); }} />}{item.type !== '일반 사진' && item.inclusion !== '원본만' && <OcrStatus key={item.id} files={item.files} onApply={text => { if (item.text?.trim() && !window.confirm('현재 글을 인식 결과로 바꿀까요?')) return; update({ text }); }} />}</>}
      {item.inclusion !== '원본만' && <label className="memory__field">글 내용<textarea value={item.text || ''} onChange={event => update({ text: event.target.value })} placeholder="글자를 직접 쓰거나 인식 결과를 적용해 주세요" /></label>}
      {item.inclusion !== '원본만' && <details className="letter-collection__details"><summary>내 손글씨로 꾸미기 · 실험 기능</summary><HandwritingSamples onApply={handwriting => update({ handwriting })} />{item.handwriting && <><p>적용한 샘플: {item.handwriting.name}</p><div className="memory__pre"><HandwrittenText text={item.text || '여기에 편지 내용이 표시돼요.'} glyphs={item.handwriting.glyphs} /></div><p>저장하지 않은 글자는 기본 글씨로 표시돼요. 인쇄 PDF에는 아직 적용되지 않아요.</p><button type="button" className="memory__secondary" onClick={() => update({ handwriting: null })}>손글씨 적용 해제</button></>}</details>}
      {item.inclusion !== '원본만' && <details className="letter-collection__details"><summary>이 편지의 편지지 변경</summary><LetterPaperPicker book={book} letter={item} setBook={setBook} /></details>}<div className="memory__row"><button type="button" disabled={index <= 0} onClick={() => move(-1)}>앞으로</button><button type="button" disabled={index === items.length - 1} onClick={() => move(1)}>뒤로</button><button type="button" onClick={() => { if (!window.confirm('이 항목을 초안에서 삭제할까요?')) return; setBook(previous => ({ ...previous, letters: previous.letters.filter(value => value.id !== selected) })); setSelected(items[index + 1]?.id || items[index - 1]?.id || null); setCrop(false); }}>삭제</button></div>
    </section>}
    {items.length > 0 && <div className="letter-collection__strip" aria-label="담은 항목">{items.map((entry, i) => <button type="button" key={entry.id} aria-pressed={selected === entry.id} onClick={() => { setSelected(entry.id); setCrop(false); }}><span>{i + 1}</span>{entry.files?.[0] ? <img src={entry.files[0].data} alt="" /> : <span className="letter-collection__text-thumb">글</span>}<small>{entry.title || '제목 없음'}</small></button>)}</div>}
    {stage === 'edit' && <button type="button" className="memory__secondary" onClick={() => setStage('collect')}>사진 더 추가하기</button>}
    {stage === 'extras' && <><button type="button" className="memory__secondary" onClick={() => addText()}>＋ 선택한 항목 뒤에 이야기 추가</button><button type="button" className="memory__secondary" onClick={() => setStage('edit')}>편지 정리로 돌아가기</button></>}
    {onReturnPreview && stage === 'edit' && <button type="button" className="memory__secondary" onClick={() => { if (items.some(entry => entry.inclusion !== '원본만' && !entry.text?.trim())) return setError('글 내용을 입력해 주세요.'); onReturnPreview(); }}>미리보기로 돌아가기</button>}
    <button type="button" className="memory__primary" disabled={!items.length || busy} onClick={() => { if (stage !== 'collect' && items.some(entry => entry.inclusion !== '원본만' && !entry.text?.trim())) return setError('글자로 정리할 항목에 내용을 입력하거나 사진 그대로를 선택해 주세요.'); setError(''); if (stage === 'collect') setStage('edit'); else if (stage === 'edit') setStage('extras'); else onPreview(); }}>{stage === 'collect' ? '편지 정리하기' : stage === 'edit' ? '사진과 이야기 더하기' : '서간집 꾸미고 미리보기'}</button>
  </div>;
}
