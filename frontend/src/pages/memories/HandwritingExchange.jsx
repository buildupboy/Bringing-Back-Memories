import { useState } from 'react';
import { readRecord, writeRecord } from './localStore.js';
import { glyphMap } from './handwritingText.js';
import { approveCandidate, makeRequestZip, readResultZip } from './handwritingExchange.js';

async function normalizedReference(data) {
  const image = new Image(); image.src = data; await image.decode();
  if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > 25000000) throw new Error('참조 이미지 크기를 확인해 주세요.');
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d'); ctx.fillStyle = 'white'; ctx.fillRect(0, 0, 128, 128);
  const scale = Math.min(112 / image.naturalWidth, 112 / image.naturalHeight);
  const width = image.naturalWidth * scale, height = image.naturalHeight * scale;
  ctx.drawImage(image, (128 - width) / 2, (128 - height) / 2, width, height);
  const pixels = ctx.getImageData(0, 0, 128, 128);
  for (let i = 0; i < pixels.data.length; i += 4) pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = Math.round(.299 * pixels.data[i] + .587 * pixels.data[i + 1] + .114 * pixels.data[i + 2]);
  ctx.putImageData(pixels, 0, 0);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('참조 이미지를 변환하지 못했어요.');
  return new Uint8Array(await blob.arrayBuffer());
}

async function resultImage(bytes) {
  const blob = new Blob([bytes], { type: 'image/png' });
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image(); image.src = url; await image.decode();
    const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true }); ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < pixels.data.length; i += 4) { const lum = .299 * pixels.data[i] + .587 * pixels.data[i + 1] + .114 * pixels.data[i + 2]; pixels.data[i + 3] = Math.min(pixels.data[i + 3], Math.max(0, Math.min(255, (245 - lum) * 3))); }
    ctx.putImageData(pixels, 0, 0); return canvas.toDataURL('image/png');
  } finally { URL.revokeObjectURL(url); }
}

export default function HandwritingExchange({ recordKey, sample, onChange, letterText }) {
  const [text, setText] = useState(letterText || '');
  const [pending, setPending] = useState([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function exportRequest() {
    setBusy(true); setMessage('');
    try {
      const refs = [...glyphMap(sample.glyphs).values()].filter(g => g.source !== 'ai' && /^[가-힣]$/u.test(g.label));
      const images = {};
      for (const glyph of refs) images[glyph.label] = await normalizedReference(glyph.data);
      const zip = makeRequestZip(recordKey, sample.glyphs, text, images);
      const url = URL.createObjectURL(new Blob([zip], { type: 'application/zip' }));
      const link = document.createElement('a'); link.href = url; link.download = 're-dmfont-request.zip'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage('요청 파일을 만들었어요. Colab에서 참조 글자의 구성 요소를 검증해 주세요.');
    } catch (error) { setMessage(error.message || '내보내지 못했어요.'); }
    finally { setBusy(false); }
  }
  async function importResult(event) {
    const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
    setBusy(true); setMessage('');
    try {
      if (file.size > 12 * 1024 * 1024) throw new Error('결과 ZIP은 12MB 이하여야 해요.');
      const entries = readResultZip(new Uint8Array(await file.arrayBuffer()), recordKey);
      const next = [];
      for (const entry of entries) next.push({ character: entry.character, data: await resultImage(entry.bytes) });
      setPending(next); setMessage(`${next.length}개 후보를 불러왔어요. 글자 모양을 확인하고 하나씩 승인해 주세요.`);
    } catch (error) { setMessage(error.message || '결과 파일을 읽지 못했어요.'); }
    finally { setBusy(false); }
  }
  async function approve(candidate) {
    setBusy(true);
    try {
      const current = await readRecord(recordKey); if (!current) throw new Error('샘플을 찾지 못했어요.');
      await writeRecord(recordKey, approveCandidate(current, candidate, crypto.randomUUID()));
      await onChange(); setPending(items => items.filter(item => item !== candidate)); setMessage('승인한 글자를 저장했어요. 편지에 적용하려면 아래 적용 버튼을 다시 눌러 주세요.');
    } catch (error) { setMessage(error.message || '저장하지 못했어요.'); }
    finally { setBusy(false); }
  }
  return <section className="memory__card"><h4>DM-Font · Colab 실험</h4>
    <p>요청 파일을 내보내 Colab에서 생성한 뒤 결과를 가져와요. 모델은 이 화면에서 실행되지 않아요. 참조 글자가 충분하지 않으면 생성할 수 없어요.</p>
    <label className="memory__field">만들 문장<textarea value={text} onChange={event => setText(event.target.value)} maxLength={5000} /></label>
    {text !== letterText && <button type="button" className="memory__secondary" disabled={busy} onClick={() => setText(letterText || '')}>현재 편지 내용 가져오기</button>}
    <button type="button" className="memory__secondary" disabled={busy} onClick={exportRequest}>Colab 요청 ZIP 내보내기</button>
    <label className="memory__field">Colab 결과 ZIP 가져오기<input type="file" accept=".zip,application/zip" disabled={busy} onChange={importResult} /></label>
    {pending.length > 0 && sample.files?.[0]?.data && <div><p>비교할 원본 손글씨 사진</p><img className="memory__thumb" src={sample.files[0].data} alt="등록한 원본 손글씨" /></div>}
    {pending.map(candidate => <div key={candidate.character} className="memory__row"><strong>{candidate.character}</strong><img className="memory__thumb" src={candidate.data} alt={`${candidate.character} 생성 후보`} /><span>{glyphMap(sample.glyphs).has(candidate.character) ? '이미 저장된 글자 있음' : '승인 전'}</span><button type="button" disabled={busy || glyphMap(sample.glyphs).has(candidate.character)} onClick={() => approve(candidate)}>승인</button><button type="button" disabled={busy} onClick={() => setPending(items => items.filter(item => item !== candidate))}>폐기</button></div>)}
    {pending.length > 0 && <p>후보는 승인 전까지 저장되거나 편지에 적용되지 않아요. 틀린 글자는 폐기하고 다시 요청하거나 사진에서 직접 선택해 주세요.</p>}
    {message && <p role="status">{message}</p>}
  </section>;
}
