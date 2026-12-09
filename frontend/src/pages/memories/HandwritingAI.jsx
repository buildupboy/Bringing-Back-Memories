import { useState } from 'react';
import { client } from '../../api/client.js';
import { readRecord, writeRecord } from './localStore.js';

async function referenceImage(file) {
  const image = new Image(); image.src = file.data; await image.decode();
  const scale = Math.min(1, 1000 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(image.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('샘플 이미지를 읽지 못했어요.');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.75);
}

async function cropInk(data) {
  const image = new Image(); image.src = data; await image.decode();
  const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true }); if (!ctx) throw new Error('생성된 이미지를 읽지 못했어요.');
  ctx.drawImage(image, 0, 0); const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let left = canvas.width, top = canvas.height, right = -1, bottom = -1;
  for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
    const i = (y * canvas.width + x) * 4; const luminance = .299 * pixels.data[i] + .587 * pixels.data[i + 1] + .114 * pixels.data[i + 2];
    pixels.data[i + 3] = Math.min(pixels.data[i + 3], Math.max(0, Math.min(255, (245 - luminance) * 3)));
    if (pixels.data[i + 3] > 60) { left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); }
  }
  if (right < left) throw new Error('생성된 글자를 찾지 못했어요. 다시 만들어 주세요.');
  ctx.putImageData(pixels, 0, 0); const padding = 12; left = Math.max(0, left - padding); top = Math.max(0, top - padding); right = Math.min(canvas.width - 1, right + padding); bottom = Math.min(canvas.height - 1, bottom + padding);
  const result = document.createElement('canvas'); result.width = right - left + 1; result.height = bottom - top + 1; result.getContext('2d').drawImage(canvas, left, top, result.width, result.height, 0, 0, result.width, result.height);
  return result.toDataURL('image/png');
}

export default function HandwritingAI({ recordKey, sample, onChange, letterText = '', onUseText }) {
  const [character, setCharacter] = useState(''); const [candidate, setCandidate] = useState(null); const [message, setMessage] = useState(''); const [busy, setBusy] = useState(false);
  const [text, setText] = useState(letterText);
  const present = new Set((sample.glyphs || []).map(glyph => glyph.label?.normalize('NFC')));
  const missing = [...new Set([...text.normalize('NFC')].filter(char => /^[가-힣]$/u.test(char) && !present.has(char)))];
  async function generate(value = character) {
    const target = value.normalize('NFC').trim();
    if (!/^[가-힣]$/u.test(target)) return setMessage('한글 음절 한 글자를 선택해 주세요.');
    if (!sample.files?.[0]?.data) return setMessage('샘플 사진을 확인해 주세요.');
    setBusy(true); setCandidate(null); setMessage('');
    try { const reference = await referenceImage(sample.files[0]); const result = await client.post('/handwriting-ai', { character: target, reference }, { timeout: 195000 }); setCandidate({ character: target, data: await cropInk(result.data) }); }
    catch (error) { setMessage(error.message || '글자를 생성하지 못했어요.'); }
    finally { setBusy(false); }
  }
  async function save() {
    setBusy(true);
    try { const current = await readRecord(recordKey); if (!current) throw new Error('샘플을 찾지 못했어요.'); await writeRecord(recordKey, { ...current, glyphs: [...(current.glyphs || []), { id: crypto.randomUUID(), label: candidate.character, data: candidate.data, source: 'ai' }] }); await onChange(); setCandidate(null); setMessage('확인한 글자를 샘플에 저장했어요. 편지에 적용하려면 아래 적용 버튼을 눌러 주세요.'); }
    catch (error) { setMessage(error.message || '글자를 저장하지 못했어요.'); }
    finally { setBusy(false); }
  }
  return <section className="memory__card"><h4>입력한 글의 손글씨 만들기</h4><p>문장에 필요한 글자 중 없는 한글을 찾아요. 샘플 사진을 OpenAI에 보내 한 글자씩 만들며, 요청마다 API 사용료가 발생할 수 있어요.</p>
    <label className="memory__field">손글씨로 만들 글<textarea value={text} maxLength={500} onChange={event => { setText(event.target.value); setCharacter(''); setCandidate(null); setMessage(''); }} placeholder="손글씨로 만들 문장을 적어 주세요" /></label>
    {onUseText && text !== letterText && <button type="button" className="memory__secondary" disabled={!text.trim() || busy} onClick={() => { if (letterText.trim() && !window.confirm('편지의 기존 글을 입력한 글로 바꿀까요?')) return; onUseText(text); setMessage('입력한 글을 편지에 넣었어요.'); }}>이 글을 편지에 넣기</button>}
    <p>아직 만들지 않은 한글 {missing.length}개{missing.length > 0 ? ` · ${missing.slice(0, 30).join(' ')}${missing.length > 30 ? ' …' : ''}` : ''}</p>
    {missing.length > 0 && <label className="memory__field">만들 글자<select value={missing.includes(character) ? character : missing[0]} disabled={busy} onChange={event => { setCharacter(event.target.value); setCandidate(null); }} >{missing.map(char => <option key={char} value={char}>{char}</option>)}</select></label>}
    {missing.length > 0 && <button type="button" className="memory__secondary" disabled={busy} onClick={() => { const next = missing.includes(character) ? character : missing[0]; setCharacter(next); generate(next); }}>{busy ? '처리 중…' : '선택한 글자 만들기'}</button>}
    {candidate && <><p>요청한 글자: <strong>{candidate.character}</strong> · 모양이 맞는지 확인해 주세요.</p><img className="memory__thumb" src={candidate.data} alt={`AI가 만든 ${candidate.character} 후보`} /><button type="button" className="memory__primary" disabled={busy} onClick={save}>이 글자 저장</button><button type="button" className="memory__secondary" disabled={busy} onClick={() => generate(candidate.character)}>다시 만들기</button></>}
    {message && <p role="status">{message}</p>}
  </section>;
}
