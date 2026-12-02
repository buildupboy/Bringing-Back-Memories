import { useState } from 'react';
import ImageCrop from './ImageCrop.jsx';
import { readRecord, writeRecord } from './localStore.js';
import { extractGlyphCandidates, extractInkLines } from './handwritingLines.js';
import { requestLetterOcr } from './letterProcessing.js';

export default function HandwritingGlyphEditor({ recordKey, sample, onChange }) {
  const [index, setIndex] = useState(null);
  const [character, setCharacter] = useState('');
  const [preview, setPreview] = useState('사랑해요');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [lines, setLines] = useState([]);
  const [line, setLine] = useState(null);
  const [method, setMethod] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [candidate, setCandidate] = useState(null);
  const [autoRows, setAutoRows] = useState([]);
  const [autoMessage, setAutoMessage] = useState('');
  const glyphs = sample.glyphs || [];
  async function findAll() {
    setBusy(true); setError(''); setAutoMessage(''); setAutoRows([]);
    try {
      const rows = [];
      for (const [fileIndex, file] of sample.files.entries()) {
        const foundLines = await extractInkLines(file);
        for (const [lineIndex, foundLine] of foundLines.entries()) {
          const found = await extractGlyphCandidates(foundLine);
          if (found.length) rows.push({ fileIndex, lineIndex, candidates: found.map(value => ({ ...value, label: '' })) });
          if (rows.reduce((count, row) => count + row.candidates.length, 0) > 500) throw new Error('찾은 영역이 너무 많아요. 더 선명하게 촬영한 사진을 사용해 주세요.');
        }
      }
      if (!rows.length) throw new Error('글자 영역을 찾지 못했어요. 밝은 배경에서 다시 촬영하거나 직접 선택해 주세요.');
      setAutoRows(rows); setAutoMessage(`${rows.length}개 줄을 찾았어요. 영역과 글자를 확인해 주세요.`);
    } catch (e) { setError(e.message || '자동으로 찾지 못했어요.'); }
    finally { setBusy(false); }
  }
  async function recognizeLabels() {
    setBusy(true); setError(''); setAutoMessage('');
    try {
      const next = autoRows.map(row => ({ ...row, candidates: row.candidates.map(value => ({ ...value })) }));
      let matched = 0;
      for (const [fileIndex, file] of sample.files.entries()) {
        const result = await requestLetterOcr([file]);
        const lines = result.text.split(/\r?\n/).map(value => [...value.normalize('NFC')].filter(char => !/\s/u.test(char)));
        const rows = next.filter(row => row.fileIndex === fileIndex);
        if (lines.length !== rows.length || rows.some((row, i) => row.candidates.length !== lines[i].length)) continue;
        rows.forEach((row, i) => row.candidates.forEach((value, j) => { value.label = lines[i][j]; matched++; }));
      }
      setAutoRows(next);
      setAutoMessage(matched ? `${matched}개 후보에 글자를 채웠어요. 잘못 연결된 글자가 없는지 반드시 확인해 주세요.` : '인식한 글자 수와 이미지 영역 수가 맞지 않아 자동으로 연결하지 못했어요. 아래에서 직접 입력하거나 잘못된 영역은 제외해 주세요.');
    } catch (e) { setError(e.message || '글자 인식에 실패했어요. 직접 입력할 수도 있어요.'); }
    finally { setBusy(false); }
  }
  async function saveAll() {
    const entries = autoRows.flatMap(row => row.candidates).filter(value => value.label.trim());
    if (!entries.length) return setError('저장할 글자를 하나 이상 입력해 주세요.');
    if (entries.some(value => [...value.label.normalize('NFC').trim()].length !== 1 || /\s/u.test(value.label.trim()))) return setError('각 영역에는 글자 한 개만 입력해 주세요.');
    setBusy(true); setError('');
    try {
      const current = await readRecord(recordKey);
      if (!current) throw new Error('샘플이 삭제됐어요.');
      const added = entries.map(value => ({ id: crypto.randomUUID(), label: value.label.normalize('NFC').trim(), data: value.data }));
      await writeRecord(recordKey, { ...current, glyphs: [...(current.glyphs || []), ...added] });
      await onChange(); setAutoRows([]); setAutoMessage(`${added.length}개 글자를 저장했어요.`);
    } catch (e) { setError(e.message || '글자를 저장하지 못했어요.'); }
    finally { setBusy(false); }
  }
  async function saveGlyph(file) {
    const label = character.normalize('NFC').trim();
    if ([...label].length !== 1 || /\s/u.test(label)) { setError('선택한 영역에 해당하는 글자 한 개를 입력해 주세요.'); return; }
    setBusy(true);
    try {
      const current = await readRecord(recordKey);
      if (!current) throw new Error('샘플이 삭제됐어요.');
      const entry = { id: crypto.randomUUID(), label, data: file.data };
      await writeRecord(recordKey, { ...current, glyphs: [...(current.glyphs || []), entry] });
      await onChange(); setCharacter(''); setIndex(null); setError('');
    } catch (e) { setError(e.message || '글자를 저장하지 못했어요.'); }
    finally { setBusy(false); }
  }
  async function removeGlyph(id) {
    setBusy(true);
    try {
      const current = await readRecord(recordKey);
      if (!current) throw new Error('샘플이 삭제됐어요.');
      await writeRecord(recordKey, { ...current, glyphs: (current.glyphs || []).filter(glyph => glyph.id !== id) });
      await onChange(); setError('');
    } catch (e) { setError(e.message || '글자를 삭제하지 못했어요.'); }
    finally { setBusy(false); }
  }
  return <section className="memory__card"><h4>사진에서 글자 모으기</h4>
    <p>글자를 고르는 방법을 선택해 주세요.</p><div className="memory__choices"><button type="button" className="memory__choice" aria-pressed={method === 'auto'} onClick={() => { setMethod('auto'); setIndex(null); }}>자동으로 찾기</button><button type="button" className="memory__choice" aria-pressed={method === 'manual'} onClick={() => { setMethod('manual'); setIndex(null); }}>직접 선택하기</button></div>
    {method === 'auto' && <><p>사진 전체에서 글자 영역을 찾아요. 잘못 나뉜 영역은 비워 두고 직접 선택할 수 있어요.</p><button type="button" className="memory__primary" disabled={busy} onClick={findAll}>{busy ? '처리 중…' : '사진 전체에서 글자 찾기'}</button>{autoRows.length > 0 && <><p>글자 인식을 요청하면 사진이 CLOVA OCR로 전송돼요. 인식 없이 직접 입력해도 돼요.</p><button type="button" className="memory__secondary" disabled={busy} onClick={recognizeLabels}>글자 인식으로 자동 입력</button>{autoRows.map((row, rowIndex) => <div key={`${row.fileIndex}-${row.lineIndex}`}><p>사진 {row.fileIndex + 1} · {row.lineIndex + 1}번째 줄</p><div className="handwriting-auto-list">{row.candidates.map((value, candidateIndex) => <label className="handwriting-auto-item" key={candidateIndex}><img src={value.data} alt={`${candidateIndex + 1}번째 영역`} /><input aria-label={`${row.lineIndex + 1}번째 줄 ${candidateIndex + 1}번째 글자`} value={value.label} onChange={event => setAutoRows(current => current.map((entry, i) => i !== rowIndex ? entry : { ...entry, candidates: entry.candidates.map((candidateValue, j) => j !== candidateIndex ? candidateValue : { ...candidateValue, label: event.target.value }) }))} /></label>)}</div></div>)}<button type="button" className="memory__primary" disabled={busy} onClick={saveAll}>확인한 글자 한꺼번에 저장</button></>}{autoMessage && <p role="status">{autoMessage}</p>}</>}
    {method === 'manual' && <p>사진에서 글자 하나를 드래그해 선택하고 내용을 입력해 주세요.</p>}
    {method === 'manual' && <>
    {sample.files.map((file, i) => <button type="button" className="memory__secondary" key={i} disabled={busy} onClick={async () => { setIndex(i); setLine(null); setCandidate(null); setCandidates([]); setLines([]); setError(''); if (method === 'manual') return; setBusy(true); try { const result = await extractInkLines(file); setLines(result); if (!result.length) setError('글씨 줄을 찾지 못했어요. 전체 사진에서 직접 선택해 주세요.'); } catch (e) { setError(e.message || '줄을 찾지 못했어요. 전체 사진에서 직접 선택해 주세요.'); } finally { setBusy(false); } }}>사진 {i + 1}에서 선택</button>)}
    {index !== null && <><p>줄을 고르거나 전체 사진에서 직접 선택할 수 있어요.</p><button type="button" onClick={() => { setLine(null); setCandidate(null); setCandidates([]); }}>전체 사진</button>{lines.map((item, i) => <button type="button" key={i} onClick={async () => { setLine(i); setCandidate(null); setCandidates([]); if (method === 'auto') { setBusy(true); try { setCandidates(await extractGlyphCandidates(item)); } catch (e) { setError(e.message); } finally { setBusy(false); } } }} aria-pressed={line === i}>{i + 1}번째 줄</button>)}{method === 'auto' && line !== null && <><p>찾은 영역을 선택해 확인하세요. 잘못 나뉜 경우 같은 줄 버튼을 다시 눌러 직접 선택하세요.</p>{candidates.map((item, i) => <button type="button" key={i} onClick={() => setCandidate(i)} aria-label={`${i + 1}번째 글자 후보`} aria-pressed={candidate === i}><img src={item.data} alt="" style={{width:50,height:55,objectFit:'contain'}} /></button>)}</>}<label className="memory__field">선택할 글자<input value={character} onChange={event => setCharacter(event.target.value)} placeholder="예: 가" /></label><ImageCrop key={`${index}-${line}-${candidate}`} file={candidate !== null ? candidates[candidate] : line === null ? sample.files[index] : lines[line]} onApply={saveGlyph} onCancel={() => { setIndex(null); setLines([]); setLine(null); setCandidate(null); setCandidates([]); }} /></>}
    </>}
    <p>모은 글자 {glyphs.length}개 · 같은 글자는 가장 최근에 저장한 모양을 미리보기에 사용해요.</p>
    {glyphs.map(glyph => <span key={glyph.id} style={{display:'inline-flex', alignItems:'center', margin:'4px'}}><img className="memory__thumb" src={glyph.data} alt={`저장한 글자 ${glyph.label}`} /><span>{glyph.label}</span><button type="button" disabled={busy} onClick={() => removeGlyph(glyph.id)} aria-label={`${glyph.label} 삭제`}>삭제</button></span>)}
    <label className="memory__field">모은 글자로 문장 미리보기<input value={preview} maxLength={120} onChange={event => setPreview(event.target.value)} /></label>
    <div aria-label={`미리보기: ${preview}`} style={{lineHeight:2}}>{[...preview.normalize('NFC')].map((char, i) => { const glyph = [...glyphs].reverse().find(item => item.label === char); return glyph ? <img key={i} src={glyph.data} alt="" style={{width:'1.4em',height:'1.4em',objectFit:'contain',verticalAlign:'middle'}} /> : <span key={i}>{char}</span>; })}</div>
    <p>등록하지 않은 글자는 기본 글씨로 표시돼요. 모은 글자를 편지 미리보기에 적용할 수 있어요. 글꼴 파일 생성과 인쇄 PDF 적용은 아직 지원하지 않아요. 계정에 보관하려면 샘플을 수정한 뒤 다시 계정에 저장해 주세요.</p>
    {error && <p role="alert">{error}</p>}
  </section>;
}
