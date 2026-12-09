import { useEffect, useRef, useState } from 'react';
import { splitCharacters, splitRanges } from './handwritingSplit.js';
import './HandwritingSplitter.css';

export default function HandwritingSplitter({ file, suggestedText = '', onApply, onCancel }) {
  const [text, setText] = useState(suggestedText);
  const [cuts, setCuts] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [error, setError] = useState('');
  const [size, setSize] = useState(null);
  const sequence = useRef(0);
  const editor = useRef(null);
  let chars = [];
  try { chars = splitCharacters(text); } catch { /* wait for valid input */ }

  useEffect(() => { editor.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }); }, []);

  useEffect(() => {
    const image = new Image(); image.onload = () => setSize({ width: image.naturalWidth, height: image.naturalHeight }); image.onerror = () => setError('이미지를 열 수 없어요.'); image.src = file.data;
  }, [file.data]);
  useEffect(() => {
    const current = ++sequence.current;
    if (!size || chars.length < 2 || cuts.length !== chars.length - 1) { setPreviews([]); return; }
    let ranges;
    try { ranges = splitRanges(size.width, cuts, chars.length); } catch { setPreviews([]); return; }
    const image = new Image(); image.src = file.data;
    image.decode().then(() => {
      const output = ranges.map(({ start, end }, i) => {
        const canvas = document.createElement('canvas'); canvas.width = end - start; canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d'); if (!context) throw new Error('이미지를 나누지 못했어요.');
        context.drawImage(image, start, 0, end - start, canvas.height, 0, 0, end - start, canvas.height);
        return { name: '직접 분할한 글자', type: 'image/png', data: canvas.toDataURL('image/png'), label: chars[i], confirmed: false };
      });
      if (sequence.current === current) setPreviews(output);
    }).catch(() => { if (sequence.current === current) setError('이미지를 나누지 못했어요.'); });
    return () => { sequence.current++; };
  }, [file.data, size, text, cuts]);

  function addCut(event) {
    if (!chars.length || cuts.length >= chars.length - 1) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.max(0.1, Math.min(99.9, (event.clientX - rect.left) / rect.width * 100));
    setPreviews([]); setCuts(previous => [...previous, x].sort((a, b) => a - b)); setError('');
  }
  return <section ref={editor} className="handwriting-split" aria-label="글자 분할 편집기">
    <h4>여러 글자를 하나씩 나누기</h4><p>영역에 적힌 한글을 입력하고 이미지에서 글자 사이를 순서대로 눌러 주세요. 경계는 아래 조절기로 다시 움직일 수 있어요.</p>
    <label className="memory__field">영역의 글자<input value={text} onChange={event => { setText(event.target.value); setCuts([]); setPreviews([]); setError(''); }} placeholder="예: 사랑하는" /></label>
    <p>글자 {chars.length}개 · 경계 {cuts.length}/{Math.max(0, chars.length - 1)}개</p>
    <div className="handwriting-split__scroll"><div className="handwriting-split__image" onClick={addCut} role="img" aria-label="글자 사이 경계를 지정할 원본 이미지"><img src={file.data} alt="" draggable="false" />{cuts.map((cut, i) => <span key={i} className="handwriting-split__line" style={{ left: `${cut}%` }}><b>{i + 1}</b></span>)}</div></div>
    {cuts.map((cut, i) => <label className="handwriting-split__control" key={i}>{i + 1}번째 경계 <input type="range" min={i ? cuts[i - 1] + 0.1 : 0.1} max={i < cuts.length - 1 ? cuts[i + 1] - 0.1 : 99.9} step="0.1" value={cut} onChange={event => { const value = Number(event.target.value); setPreviews([]); setCuts(previous => previous.map((item, j) => i === j ? value : item)); }} /> {cut.toFixed(1)}%</label>)}
    <button type="button" onClick={() => { setCuts([]); setPreviews([]); }}>경계 다시 지정</button>
    {previews.length > 0 && <><p>각 이미지에 해당 글자 하나만 있는지 확인해 주세요. 다음 화면에서 글자마다 확인 후 저장할 수 있어요.</p><div className="handwriting-split__previews">{previews.map((item, i) => <figure key={i}><img src={item.data} alt={`${item.label} 분할 미리보기`} /><figcaption>{item.label}</figcaption></figure>)}</div></>}
    {error && <p role="alert">{error}</p>}
    <div className="handwriting-split__actions"><button type="button" onClick={onCancel}>취소</button><button type="button" disabled={!chars.length || previews.length !== chars.length} onClick={() => { try { splitRanges(size.width, cuts, chars.length); onApply(previews); } catch (e) { setError(e.message); } }}>글자 후보로 만들기</button></div>
  </section>;
}
