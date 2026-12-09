import { useState } from 'react';
import ImageCrop from './ImageCrop.jsx';
import { readRecord, writeRecord } from './localStore.js';
import { extractGlyphCandidates, extractInkLines, splitLineByText } from './handwritingLines.js';
import { requestLetterOcr } from './letterProcessing.js';
import HandwrittenText from './HandwrittenText.jsx';
import { normalizeGlyphLabel } from './handwritingOcr.js';
import HandwritingSplitter from './HandwritingSplitter.jsx';
import { cropOcrFields } from './handwritingOcrRegions.js';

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
  const [ocrStatus, setOcrStatus] = useState('idle');
  const [extractStatus, setExtractStatus] = useState('idle');
  const [ocrResults, setOcrResults] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editingLabel, setEditingLabel] = useState('');
  const [cropCandidate, setCropCandidate] = useState(null);
  const [splitCandidate, setSplitCandidate] = useState(null);
  const glyphs = sample.glyphs || [];
  async function recognizeAndSplit() {
    setMethod('auto'); setSplitCandidate(null); setCropCandidate(null);
    setBusy(true); setError(''); setAutoMessage(''); setOcrStatus('running'); setExtractStatus('running');
    try {
      const rows = [], results = [];
      for (const [fileIndex, file] of sample.files.entries()) {
        const result = await requestLetterOcr([file]);
        const found = await cropOcrFields(file, result.pages[0]?.fields || [], fileIndex);
        rows.push(...found);
        results.push({ fileIndex, text: result.text, matched: found.reduce((n, row) => n + row.candidates.filter(c => c.label).length, 0) });
      }
      setAutoRows(rows); setOcrResults(results); setOcrStatus('complete'); setExtractStatus('complete');
      setAutoMessage(rows.length ? '자동 분리는 추정 결과입니다. 이미지와 글자를 모두 확인한 후 저장하세요.' : '좌표가 있는 한글 영역을 찾지 못했어요. 기존 영역 찾기 또는 직접 선택을 이용해 주세요.');
    } catch (e) { setOcrStatus('error'); setExtractStatus('error'); setError(e.message || 'OCR 인식에 실패했어요.'); }
    finally { setBusy(false); }
  }
  async function findAll() {
    setSplitCandidate(null); setCropCandidate(null);
    setBusy(true); setError(''); setAutoMessage(''); setAutoRows([]);
    setOcrStatus('idle'); setOcrResults([]); setExtractStatus('running');
    try {
      const rows = [];
      for (const [fileIndex, file] of sample.files.entries()) {
        const foundLines = await extractInkLines(file);
        for (const [lineIndex, foundLine] of foundLines.entries()) {
          const found = await extractGlyphCandidates(foundLine);
          if (found.length) rows.push({ fileIndex, lineIndex, lineImage: foundLine, candidates: found.map(value => ({ ...value, label: '', confirmed: false })) });
          if (rows.reduce((count, row) => count + row.candidates.length, 0) > 500) throw new Error('찾은 영역이 너무 많아요. 더 선명하게 촬영한 사진을 사용해 주세요.');
        }
      }
      if (!rows.length) throw new Error('글자 영역을 찾지 못했어요. 밝은 배경에서 다시 촬영하거나 직접 선택해 주세요.');
      setAutoRows(rows); setExtractStatus('complete'); setAutoMessage(`${rows.length}개 줄을 찾았어요. 영역과 글자를 확인해 주세요.`);
    } catch (e) { setExtractStatus('error'); setError(e.message || '자동으로 찾지 못했어요.'); }
    finally { setBusy(false); }
  }
  async function recognizeLabels() {
    setSplitCandidate(null); setCropCandidate(null);
    setBusy(true); setError(''); setAutoMessage(''); setOcrStatus('running'); setOcrResults([]);
    try {
      let next = autoRows;
      let matched = 0;
      const results = [];
      for (const [fileIndex, file] of sample.files.entries()) {
        const result = await requestLetterOcr([file]);
        const lines = result.text.split(/\r?\n/);
        const fileRows = next.filter(row => row.fileIndex === fileIndex);
        let count = 0;
        if (lines.length === fileRows.length) {
          const replacement = new Map();
          for (let i = 0; i < fileRows.length; i++) {
            const split = await splitLineByText(fileRows[i].lineImage, lines[i]);
            if (split) { replacement.set(fileRows[i], split); count += split.length; }
            else {
              const words = lines[i].trim().split(/\s+/u);
              if (words.length === fileRows[i].candidates.length) replacement.set(fileRows[i], fileRows[i].candidates.map((candidate, j) => ({ ...candidate, splitText: words[j] })));
            }
          }
          next = next.map(row => row.fileIndex === fileIndex ? { ...row, ocrText: lines[row.lineIndex] || '', candidates: replacement.get(row) || row.candidates } : row);
        }
        matched += count;
        setAutoRows(next);
        results.push({ fileIndex, text: result.text, matched: count });
        setOcrResults([...results]);
      }
      setAutoRows(next);
      setOcrStatus('complete');
      setAutoMessage(matched ? `${matched}개 후보에 글자를 채웠어요. 잘못 연결된 글자가 없는지 반드시 확인해 주세요.` : '인식한 글자 수와 이미지 영역 수가 맞지 않아 자동으로 연결하지 못했어요. 아래에서 직접 입력하거나 잘못된 영역은 제외해 주세요.');
    } catch (e) { setOcrStatus('error'); setError(e.message || '글자 인식에 실패했어요. 직접 입력할 수도 있어요.'); }
    finally { setBusy(false); }
  }
  async function saveAll() {
    setSplitCandidate(null); setCropCandidate(null);
    const entries = autoRows.flatMap(row => row.candidates).filter(value => value.confirmed && value.label.trim());
    if (!entries.length) return setError('저장할 글자를 하나 이상 입력해 주세요.');
    if (entries.some(value => !value.confirmed)) return setError('저장할 글자가 각각 한 글자인지 확인해 주세요.');
    try { entries.forEach(value => normalizeGlyphLabel(value.label)); } catch (e) { return setError(e.message); }
    setBusy(true); setError('');
    try {
      const current = await readRecord(recordKey);
      if (!current) throw new Error('샘플이 삭제됐어요.');
      const added = entries.map(value => ({ id: crypto.randomUUID(), label: value.label.normalize('NFC').trim(), data: value.data }));
      await writeRecord(recordKey, { ...current, glyphs: [...(current.glyphs || []), ...added] });
      await onChange(); setAutoRows(rows => rows.map(row => ({ ...row, candidates: row.candidates.filter(value => !value.confirmed) }))); setAutoMessage(`${added.length}개 글자를 저장했어요. 확인하지 않은 후보는 남겨 두었어요.`);
    } catch (e) { setError(e.message || '글자를 저장하지 못했어요.'); }
    finally { setBusy(false); }
  }
  async function saveCandidate(rowIndex, candidateIndex) {
    setSplitCandidate(null); setCropCandidate(null);
    const item = autoRows[rowIndex]?.candidates[candidateIndex];
    if (!item) return;
    if (!item.confirmed) return setError('이미지에 한 글자만 있는지 확인해 주세요.');
    let label;
    try { label = normalizeGlyphLabel(item.label); } catch (e) { setError(e.message); return; }
    setBusy(true); setError('');
    try {
      const current = await readRecord(recordKey);
      if (!current) throw new Error('샘플이 삭제됐어요.');
      await writeRecord(recordKey, { ...current, glyphs: [...(current.glyphs || []), { id: crypto.randomUUID(), label, data: item.data }] });
      await onChange();
      setAutoRows(rows => rows.map((row, i) => i === rowIndex ? { ...row, candidates: row.candidates.filter((_, j) => j !== candidateIndex) } : row));
      setAutoMessage(`‘${label}’ 글자를 저장했어요.`);
    } catch (e) { setError(e.message || '글자를 저장하지 못했어요.'); }
    finally { setBusy(false); }
  }
  async function renameGlyph(glyph) {
    let label;
    try { label = normalizeGlyphLabel(editingLabel); } catch (e) { setError(e.message); return; }
    setBusy(true); setError('');
    try {
      const current = await readRecord(recordKey);
      if (!current) throw new Error('샘플이 삭제됐어요.');
      await writeRecord(recordKey, { ...current, glyphs: (current.glyphs || []).map(item => item.id === glyph.id ? { ...item, label } : item) });
      await onChange(); setEditingId(null);
    } catch (e) { setError(e.message || '글자를 수정하지 못했어요.'); }
    finally { setBusy(false); }
  }
  async function saveGlyph(file) {
    let label;
    try { label = normalizeGlyphLabel(character); } catch (e) { setError(e.message); return; }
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
    <p>사진을 CLOVA OCR로 보내 자동 인식하고 분리합니다. OCR 이용 요금이 발생할 수 있습니다.</p>
    <button type="button" className="memory__primary" disabled={busy || !sample.files?.length} onClick={recognizeAndSplit}>사진 자동 인식 및 글자 분리</button>
    <p>사진 저장만으로는 글자가 인식되지 않아요. 먼저 글자 영역을 찾은 뒤 OCR을 실행해 주세요.</p>
    <div className="handwriting-originals">{(sample.files || []).map((file, i) => <figure key={i}><img src={file.data} alt={`등록한 손글씨 사진 ${i + 1}`} /><figcaption>원본 사진 {i + 1}</figcaption></figure>)}</div>
    <p>영역 찾기: {extractStatus === 'idle' ? '아직 실행하지 않았어요.' : extractStatus === 'running' ? '찾는 중이에요.' : extractStatus === 'error' ? '찾지 못했어요.' : '완료했어요.'} · OCR: {ocrStatus === 'idle' ? '아직 실행하지 않았어요.' : ocrStatus === 'running' ? '인식 중이에요.' : ocrStatus === 'error' ? '인식에 실패했어요.' : '완료했어요.'}</p>
    <p>글자를 고르는 방법을 선택해 주세요.</p><div className="memory__choices"><button type="button" className="memory__choice" aria-pressed={method === 'auto'} onClick={() => { setMethod('auto'); setIndex(null); }}>자동으로 찾기</button><button type="button" className="memory__choice" aria-pressed={method === 'manual'} onClick={() => { setMethod('manual'); setIndex(null); }}>직접 선택하기</button></div>
    {method === 'auto' && <><p>사진 전체에서 글자 영역을 찾아요. 잘못 나뉜 영역은 삭제하고 직접 선택할 수 있어요.</p>
      <button type="button" className="memory__primary" disabled={busy} onClick={findAll}>{busy ? '처리 중…' : '1. 사진 전체에서 글자 영역 찾기'}</button>
      {ocrResults.map(result => <div key={result.fileIndex}><p>사진 {result.fileIndex + 1} OCR 결과{result.matched ? ` · ${result.matched}개 영역에 연결됨` : ' · 영역과 자동 연결되지 않음'}</p><p className="memory__pre">{result.text || '인식된 텍스트가 없어요.'}</p></div>)}
      {autoRows.some(row => row.candidates.length) && <><p>찾은 영역 {autoRows.reduce((total, row) => total + row.candidates.length, 0)}개 · 글자 인식을 요청하면 원본 사진이 CLOVA OCR로 전송돼요. 인식 없이 직접 입력해도 돼요.</p>
      <button type="button" className="memory__secondary" disabled={busy} onClick={recognizeLabels}>2. OCR 글자 인식 실행</button>
      {autoRows.map((row, rowIndex) => row.candidates.length > 0 && <div key={`row-${row.fileIndex}-${row.lineIndex}`}><p>사진 {row.fileIndex + 1} · {row.lineIndex + 1}번째 줄</p><button type="button" disabled={busy} onClick={() => setSplitCandidate({ rowIndex, candidateIndex: null })}>이 줄 글자 분할</button>{row.ocrText && <p>OCR: {row.ocrText}</p>}<img src={row.lineImage.data} alt={`${row.lineIndex + 1}번째 줄 원본`} style={{maxWidth:'100%', maxHeight:120, objectFit:'contain'}} /><p>자동 분리는 추정입니다. 각 이미지에 글자 한 개만 있는지 직접 확인해 주세요. 붙은 글자는 직접 선택해 주세요.</p><div className="handwriting-auto-list">{row.candidates.map((value, candidateIndex) => <div className="handwriting-auto-item" key={candidateIndex}><img src={value.data} alt={`${candidateIndex + 1}번째 글자 후보`} /><label>글자<input aria-label={`${row.lineIndex + 1}번째 줄 ${candidateIndex + 1}번째 글자`} value={value.label} disabled={busy} onChange={event => { const label = event.target.value; setAutoRows(current => current.map((entry, i) => i !== rowIndex ? entry : { ...entry, candidates: entry.candidates.map((candidateValue, j) => j !== candidateIndex ? candidateValue : { ...candidateValue, label, confirmed: false }) })); }} /></label><label><input type="checkbox" checked={Boolean(value.confirmed)} disabled={busy} onChange={event => { const confirmed = event.target.checked; setAutoRows(rows => rows.map((entry, i) => i === rowIndex ? { ...entry, candidates: entry.candidates.map((item, j) => j === candidateIndex ? { ...item, confirmed } : item) } : entry)); }} />한 글자와 문자가 맞아요</label><button type="button" disabled={busy} onClick={() => setSplitCandidate({ rowIndex, candidateIndex })}>글자 분할</button><button type="button" disabled={busy} onClick={() => setCropCandidate({ rowIndex, candidateIndex })}>범위 수정</button><button type="button" disabled={busy || !value.confirmed} onClick={() => saveCandidate(rowIndex, candidateIndex)}>저장</button><button type="button" disabled={busy} onClick={() => { setSplitCandidate(null); setCropCandidate(null); setAutoRows(rows => rows.map((entry, i) => i === rowIndex ? { ...entry, candidates: entry.candidates.filter((_, j) => j !== candidateIndex) } : entry)); }}>제외</button></div>)}</div>{splitCandidate?.rowIndex === rowIndex && autoRows[splitCandidate.rowIndex] && <HandwritingSplitter key={`split-${splitCandidate.rowIndex}-${splitCandidate.candidateIndex}`} file={splitCandidate.candidateIndex === null ? autoRows[splitCandidate.rowIndex].lineImage : autoRows[splitCandidate.rowIndex].candidates[splitCandidate.candidateIndex]} suggestedText={splitCandidate.candidateIndex === null ? autoRows[splitCandidate.rowIndex].ocrText || '' : autoRows[splitCandidate.rowIndex].candidates[splitCandidate.candidateIndex]?.splitText || ''} onCancel={() => setSplitCandidate(null)} onApply={items => { const { rowIndex, candidateIndex } = splitCandidate; setAutoRows(rows => rows.map((entry, i) => i !== rowIndex ? entry : { ...entry, candidates: candidateIndex === null ? items : [...entry.candidates.slice(0, candidateIndex), ...items, ...entry.candidates.slice(candidateIndex + 1)] })); setSplitCandidate(null); }} />}</div>)}

      {cropCandidate && autoRows[cropCandidate.rowIndex]?.candidates[cropCandidate.candidateIndex] && <ImageCrop requireSelection key={`crop-${cropCandidate.rowIndex}-${cropCandidate.candidateIndex}`} file={autoRows[cropCandidate.rowIndex].lineImage} onCancel={() => setCropCandidate(null)} onApply={file => { const { rowIndex, candidateIndex } = cropCandidate; setAutoRows(rows => rows.map((entry, i) => i === rowIndex ? { ...entry, candidates: entry.candidates.map((item, j) => j === candidateIndex ? { ...item, data: file.data, confirmed: false } : item) } : entry)); setCropCandidate(null); }} />}
      <p>저장된 글자 {glyphs.length}개 · 확인 필요 {autoRows.flatMap(row => row.candidates).filter(value => !value.confirmed).length}개 · 저장 가능 {autoRows.flatMap(row => row.candidates).filter(value => value.confirmed).length}개</p>
      <button type="button" className="memory__secondary" disabled={busy} onClick={() => setAutoRows(rows => rows.map(row => ({ ...row, candidates: row.candidates.map(value => /^[가-힣]$/u.test(value.label.normalize('NFC').trim()) ? { ...value, confirmed: true } : value) })))}>모든 글자 이미지와 문자가 맞는지 확인했어요</button>
      <button type="button" className="memory__primary" disabled={busy} onClick={saveAll}>확인한 글자 한꺼번에 저장</button></>}{autoMessage && <p role="status">{autoMessage}</p>}</>}
    {method === 'manual' && <p>사진에서 글자 하나를 드래그해 선택하고 내용을 입력해 주세요.</p>}
    {method === 'manual' && <>
    {sample.files.map((file, i) => <button type="button" className="memory__secondary" key={i} disabled={busy} onClick={async () => { setIndex(i); setLine(null); setCandidate(null); setCandidates([]); setLines([]); setError(''); if (method === 'manual') return; setBusy(true); try { const result = await extractInkLines(file); setLines(result); if (!result.length) setError('글씨 줄을 찾지 못했어요. 전체 사진에서 직접 선택해 주세요.'); } catch (e) { setError(e.message || '줄을 찾지 못했어요. 전체 사진에서 직접 선택해 주세요.'); } finally { setBusy(false); } }}>사진 {i + 1}에서 선택</button>)}
    {index !== null && <><p>줄을 고르거나 전체 사진에서 직접 선택할 수 있어요.</p><button type="button" onClick={() => { setLine(null); setCandidate(null); setCandidates([]); }}>전체 사진</button>{lines.map((item, i) => <button type="button" key={i} onClick={async () => { setLine(i); setCandidate(null); setCandidates([]); if (method === 'auto') { setBusy(true); try { setCandidates(await extractGlyphCandidates(item)); } catch (e) { setError(e.message); } finally { setBusy(false); } } }} aria-pressed={line === i}>{i + 1}번째 줄</button>)}{method === 'auto' && line !== null && <><p>찾은 영역을 선택해 확인하세요. 잘못 나뉜 경우 같은 줄 버튼을 다시 눌러 직접 선택하세요.</p>{candidates.map((item, i) => <button type="button" key={i} onClick={() => setCandidate(i)} aria-label={`${i + 1}번째 글자 후보`} aria-pressed={candidate === i}><img src={item.data} alt="" style={{width:50,height:55,objectFit:'contain'}} /></button>)}</>}<label className="memory__field">선택할 글자<input value={character} onChange={event => setCharacter(event.target.value)} placeholder="예: 가" /></label><ImageCrop requireSelection key={`${index}-${line}-${candidate}`} file={candidate !== null ? candidates[candidate] : line === null ? sample.files[index] : lines[line]} onApply={saveGlyph} onCancel={() => { setIndex(null); setLines([]); setLine(null); setCandidate(null); setCandidates([]); }} /></>}
    </>}
    <p>저장한 글자 {glyphs.length}개 · 같은 글자는 원본을 우선 사용하고 같은 출처에서는 최근 모양을 사용해요.</p>
    {!glyphs.length && <p>아직 저장된 글자가 없습니다. 사진에서 영역을 찾거나 직접 선택해 주세요.</p>}
    {glyphs.map(glyph => <span key={glyph.id} style={{display:'inline-flex', alignItems:'center', margin:'4px'}}><img className="memory__thumb" src={glyph.data} alt={`저장한 글자 ${glyph.label}`} />{editingId === glyph.id ? <><input aria-label="수정할 글자" value={editingLabel} disabled={busy} onChange={event => setEditingLabel(event.target.value)} /><button type="button" disabled={busy} onClick={() => renameGlyph(glyph)}>수정 저장</button><button type="button" disabled={busy} onClick={() => setEditingId(null)}>취소</button></> : <><span>{glyph.label}{glyph.source === 'ai' ? ' (AI)' : ''}</span><button type="button" disabled={busy} onClick={() => { setEditingId(glyph.id); setEditingLabel(glyph.label); }}>수정</button></>}<button type="button" disabled={busy} onClick={() => removeGlyph(glyph.id)} aria-label={`${glyph.label} 삭제`}>삭제</button></span>)}
    <label className="memory__field">모은 글자로 문장 미리보기<input value={preview} maxLength={120} onChange={event => setPreview(event.target.value)} /></label>
    <div style={{lineHeight:2}}><HandwrittenText text={preview} glyphs={glyphs} highlightMissing /></div>
    <p>등록하지 않은 글자는 기본 글씨로 표시돼요. 모은 글자는 편지 미리보기와 인쇄 내지에 적용할 수 있어요. 글꼴 파일 생성은 아직 지원하지 않아요. 계정에 보관하려면 샘플을 수정한 뒤 다시 계정에 저장해 주세요.</p>
    {error && <p role="alert">{error}</p>}
  </section>;
}
