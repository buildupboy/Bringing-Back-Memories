import { useEffect, useRef, useState } from 'react';
import { readFile } from './draft.js';
import { createKaggleHandwritingJob, downloadKaggleHandwritingResult, getHandwritingCapabilities, getKaggleHandwritingJob } from '../../api/handwritingEruku.api.js';
import { recognizeLetterImage } from '../../api/letterOcr.api.js';
import { acceptLineCandidate, composeHandwritingPages, discardLineCandidate, LETTER_MAX_LINES, lineCandidate, splitHandwritingLetter } from './handwritingLetter.js';
import { makeKaggleRequest, readKaggleResult } from './handwritingKaggleExchange.js';
import ImageCrop from './ImageCrop.jsx';

const initial = { text: '', style: '', reference: null, lines: [], fontHeight: 68, lineGap: 36, margin: 100, marginX: 100, marginY: 100, paragraphGap: 40, paperSize: 'a5', paperDesign: 'white', paperCrop: null };
export default function HandwritingLetter({ draft, initialText = '', initialReference = null, referenceOptions = [], onChange, onApply }) {
  const [state, setState] = useState(() => ({ ...initial, text: initialText, reference: initialReference, ...draft, ...(draft && !draft.lines?.length && initialText ? { text: initialText } : {}), lines: (draft?.lines || []).map(line => line.status === '생성 중' ? { ...line, status: line.image ? '완료' : '대기' } : line) }));
  const [cap, setCap] = useState(null), [capError, setCapError] = useState(null), [busy, setBusy] = useState(false);
  const [kaggleConsent, setKaggleConsent] = useState(false);
  const [error, setError] = useState(''), [notice, setNotice] = useState(''), [preview, setPreview] = useState(null);
  const [crop, setCrop] = useState(false);
  const [cropPaper, setCropPaper] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const ocrAttemptedFor = useRef(null);
  useEffect(() => { let active = true; getHandwritingCapabilities().then(value => { if (active) setCap(value); }).catch(e => { if (active) setCapError(e.status === 401 || e.status === 403 ? '로그인 또는 사용 권한을 확인해 주세요.' : '서비스 설정을 확인하지 못했어요. 연결을 확인하고 다시 열어 주세요.'); }); return () => { active = false; }; }, []);
  const save = value => { setState(value); onChange(value); };
  const invalidate = patch => { if (state.lines.some(x => x.image) && !window.confirm('변경하면 생성한 줄이 지워집니다. 계속할까요?')) return false; save({ ...state, ...patch, lines: [], kaggleRequestId: undefined }); setPreview(null); setKaggleConsent(false); return true; };
  const plan = splitHandwritingLetter(state.text);
  const count = plan.filter(x => !x.blank).length;
  const recognizeReference = async () => {
    if (!state.reference || busy) return;
    setBusy(true); setError(''); setNotice('사진 속 글자를 읽고 있어요…');
    try {
      const blob = await (await fetch(state.reference.data)).blob();
      const result = await recognizeLetterImage(blob);
      if (!result.text?.trim()) throw new Error('사진에서 글을 읽지 못했어요. 직접 입력해 주세요.');
      if (result.text.trim().length > 100) throw new Error('읽은 문장이 너무 길어요. 참고할 한 줄을 직접 입력해 주세요.');
      if (invalidate({ style: result.text.trim() })) setNotice('사진에서 읽은 글을 확인해 주세요.');
    } catch (e) { setError(e.message || '사진의 글을 읽지 못했어요. 직접 입력해 주세요.'); }
    finally { setBusy(false); }
  };
  useEffect(() => {
    const referenceData = state.reference?.data;
    if (!cap?.ocrEnabled || !referenceData || state.style.trim() || ocrAttemptedFor.current === referenceData) return;
    ocrAttemptedFor.current = referenceData;
    void recognizeReference();
  }, [cap?.ocrEnabled, state.reference?.data, state.style]);
  const exportKaggleRequest = async () => {
    if (busy) return;
    const targets = plan.filter(line => !line.blank).map(line => line.text.trim());
    if (!state.reference || !targets.length || targets.length > LETTER_MAX_LINES || !state.style.trim()) return setError(`참고 사진과 문장을 확인해 주세요. Kaggle T4는 최대 ${LETTER_MAX_LINES}줄을 한 번에 생성해요.`);
    if (!kaggleConsent) return setError('사진과 문장을 비공개 Kaggle 데이터셋으로 가져가 처리하는 데 동의해 주세요.');
    if (state.lines.some(line => line.pendingText != null && line.pendingText !== line.text)) return setError('수정 중인 줄을 먼저 편지 내용에 반영한 뒤 요청 ZIP을 만들어 주세요.');
    setBusy(true); setError('');
    try {
      const requestId = crypto.randomUUID();
      const { bytes } = await makeKaggleRequest(state.reference, state.style, targets, requestId);
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/zip' }));
      const link = document.createElement('a'); link.href = url; link.download = 're-eruku-request.zip'; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      save({ ...state, kaggleRequestId: requestId });
      setNotice('요청 ZIP을 받았어요. 안내에 따라 Kaggle T4에서 실행한 뒤 결과 ZIP을 가져와 주세요.');
    } catch (e) { setError(e.message || '요청 ZIP을 만들지 못했어요.'); }
    finally { setBusy(false); }
  };
  const runKaggleAutomatically = async () => {
    if (busy) return;
    const targets = plan.filter(line => !line.blank).map(line => line.text.trim());
    if (!state.reference || !targets.length || targets.length > LETTER_MAX_LINES || !state.style.trim()) return setError(`참고 사진과 문장을 확인해 주세요. 최대 ${LETTER_MAX_LINES}줄을 한 번에 생성해요.`);
    if (!kaggleConsent) return setError('사진과 문장을 비공개 Kaggle 데이터셋에서 처리하는 데 동의해 주세요.');
    if (state.lines.some(line => line.pendingText != null && line.pendingText !== line.text)) return setError('수정 중인 줄을 먼저 반영한 뒤 다시 요청해 주세요.');
    setBusy(true); setError(''); setNotice('요청을 Kaggle T4에 보내고 있어요.');
    try {
      const requestId = crypto.randomUUID();
      const { bytes } = await makeKaggleRequest(state.reference, state.style, targets, requestId);
      let binary = '';
      for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
      const { jobId } = await createKaggleHandwritingJob({ requestZip: btoa(binary), consent: true });
      save({ ...state, kaggleRequestId: requestId });
      let status;
      for (let elapsed = 0; elapsed < 70 * 60 * 1000; elapsed += 15000) {
        await new Promise(resolve => setTimeout(resolve, elapsed === 0 ? 5000 : 15000));
        status = await getKaggleHandwritingJob(jobId);
        if (status.status === 'complete') break;
        if (status.status === 'error') throw new Error(status.error || 'Kaggle T4 실행에 실패했어요.');
        setNotice(status.status === 'queued' ? 'Kaggle에서 T4 작업을 대기 중이에요.' : 'Kaggle T4에서 손글씨를 만들고 있어요. 이 화면을 열어 두세요.');
      }
      if (status?.status !== 'complete') throw new Error('Kaggle 작업 대기 시간이 길어졌어요. 잠시 후 작업 상태를 확인해 주세요.');
      const archive = await downloadKaggleHandwritingResult(jobId);
      const imported = await readKaggleResult(new Uint8Array(archive), { requestId, lines: targets });
      const lines = state.lines.length ? [...state.lines] : plan.map(line => ({ ...line, status: line.blank ? '빈 줄' : '대기' }));
      let resultIndex = 0;
      const next = lines.map(line => {
        if (line.blank) return line;
        const result = imported[resultIndex++];
        return line.image ? lineCandidate(line, result.image, result.text) : { ...line, text: result.text, image: result.image, status: '완료' };
      });
      const updated = { ...state, lines: next, kaggleRequestId: undefined };
      save(updated); setPreview(await composeHandwritingPages(next, updated)); setPageIndex(0);
      setNotice(`${imported.length}줄의 Kaggle T4 결과를 적용했어요.`);
    } catch (e) { setError(e.message || 'Kaggle T4 생성에 실패했어요.'); }
    finally { setBusy(false); }
  };
  const importKaggleResult = async event => {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    if (!state.kaggleRequestId) return setError('현재 편지 내용으로 먼저 Kaggle 요청 ZIP을 만들어 주세요.');
    if (state.lines.some(line => line.pendingText != null && line.pendingText !== line.text)) return setError('수정 중인 줄을 먼저 반영한 뒤 새 Kaggle 요청 ZIP을 만들어 주세요.');
    if (file.size > 55 * 1024 * 1024) return setError('결과 ZIP은 55MB 이하 파일만 가져올 수 있어요.');
    setBusy(true); setError(''); setNotice('');
    try {
      const targets = plan.filter(line => !line.blank).map(line => line.text.trim());
      const imported = await readKaggleResult(new Uint8Array(await file.arrayBuffer()), { requestId: state.kaggleRequestId, lines: targets });
      const lines = state.lines.length ? [...state.lines] : plan.map(line => ({ ...line, status: line.blank ? '빈 줄' : '대기' }));
      let resultIndex = 0;
      const next = lines.map(line => {
        if (line.blank) return line;
        const result = imported[resultIndex++];
        return line.image ? lineCandidate(line, result.image, result.text) : { ...line, text: result.text, image: result.image, status: '완료' };
      });
      save({ ...state, lines: next, kaggleRequestId: undefined }); setPreview(null);
      setNotice(`${imported.length}줄의 Kaggle T4 결과를 가져왔어요. 글씨와 문장을 확인한 뒤 미리보기를 갱신해 주세요.`);
    } catch (e) { setError(e.message || 'Kaggle 결과를 가져오지 못했어요.'); }
    finally { setBusy(false); }
  };
  const render = async () => { try { setPreview(await composeHandwritingPages(state.lines, state)); setPageIndex(0); setError(''); } catch (e) { setError(e.message); } };
  const updatePaper = async patch => {
    const next = { ...state, ...patch };
    save(next);
    try { setPreview(await composeHandwritingPages(next.lines, next)); setPageIndex(0); setError(''); }
    catch (e) { setError(e.message || '편지지를 바꾸지 못했어요.'); }
  };
  const applyPaperCrop = async area => {
    const base = state.paperCrop || { left: 0, top: 0, right: 100, bottom: 100 };
    const nextCrop = {
      left: base.left + (base.right - base.left) * area.left / 100,
      top: base.top + (base.bottom - base.top) * area.top / 100,
      right: base.left + (base.right - base.left) * area.right / 100,
      bottom: base.top + (base.bottom - base.top) * area.bottom / 100,
    };
    await updatePaper({ paperCrop: nextCrop });
    setCropPaper(false);
  };
  const completed = state.lines.filter(x => x.image).length;
  return <section className="memory__card"><h3>손글씨로 편지 만들기</h3>
    <details open><summary>사진·편지 내용 설정</summary>
    {capError && <p role="alert">{capError}</p>}
    <p>참고 사진과 편지 문장은 동의 후 비공개 Kaggle 데이터셋을 통해 T4에서 처리됩니다.</p>
    {referenceOptions.length > 0 && <label className="memory__field">모아 둔 사진에서 참고할 손글씨 선택<select disabled={busy} defaultValue="" onChange={e=>{const selected=referenceOptions.find(option=>option.id===e.target.value);if(selected && invalidate({reference:selected.file,style:''}))e.target.value='';}}><option value="">사진 선택하기</option>{referenceOptions.map(option=><option key={option.id} value={option.id}>{option.label}</option>)}</select></label>}
    <label className="memory__field">참고할 사진 직접 선택<input type="file" accept="image/png,image/jpeg" disabled={busy} onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; if (!['image/png', 'image/jpeg'].includes(f.type) || f.size > 10485760) return setError('10MB 이하 PNG 또는 JPG를 선택해 주세요.'); const reference = await readFile(f); if (invalidate({ reference, style: '' })) {} }} /></label>
    {state.reference && <><img className="memory__image" src={state.reference.data} alt="손글씨 참조" /><details><summary>참고 사진 영역 조절</summary><button type="button" disabled={busy} onClick={() => setCrop(true)}>사진에서 한 줄 선택</button>{crop && <ImageCrop file={state.reference} requireSelection onCancel={() => setCrop(false)} onApply={reference => { if (invalidate({ reference, style: '' })) setCrop(false); }} />}</details></>}
    {initialText && initialText !== state.text && <p role="status">작성한 편지와 손글씨 생성창의 내용이 달라요. <button type="button" disabled={busy} onClick={() => invalidate({text:initialText})}>작성한 글 가져오기</button></p>}
    <label className="memory__field">편지 내용<textarea disabled={busy} maxLength={1000} value={state.text} onChange={e => invalidate({ text: e.target.value })} /></label>
    <details><summary>생성 전 세부 정보</summary><p>{Array.from(state.text).length}자 · 생성 {count}줄 · Kaggle T4 배치당 최대 {LETTER_MAX_LINES}줄</p><ol>{plan.map((line, i) => <li key={i}>{line.blank ? '(빈 줄)' : line.text}{line.forcedSplit && <small> · 긴 단어를 나누었어요. 줄을 확인해 주세요.</small>}</li>)}</ol></details>
    {state.reference && <details open={!state.style.trim() || !cap?.ocrEnabled}><summary>참고 사진의 글 확인</summary><p>사진을 선택하면 글자를 자동으로 읽어요. 읽은 문장을 확인하고 필요하면 고쳐 주세요.</p><label className="memory__field">참조 사진에 적힌 문장 (자동 인식 또는 직접 입력)<input disabled={busy} maxLength={100} value={state.style} onChange={e => invalidate({ style: e.target.value })} /></label>
    {cap?.ocrEnabled && <><button type="button" className="memory__primary memory__ocr-read" disabled={busy || !state.reference} onClick={recognizeReference}>{busy ? '사진 속 글자를 읽고 있어요…' : '사진 속 글자 읽어오기'}</button><p>읽은 문장을 확인하고 필요하면 수정한 뒤 손글씨로 만들어 주세요.</p></>}</details>}
    <label><input type="checkbox" disabled={busy} checked={kaggleConsent} onChange={e => setKaggleConsent(e.target.checked)} /> 참고 사진과 편지 내용을 비공개 Kaggle 계정에서 손글씨 생성에 사용하는 데 동의합니다.</label>
    <button type="button" className="memory__primary" disabled={busy || !state.reference || !state.style.trim() || !count || count > LETTER_MAX_LINES || !kaggleConsent || !cap?.kaggleDevEnabled} onClick={runKaggleAutomatically}>{busy ? 'Kaggle T4 실행 중…' : completed ? 'Kaggle T4에서 다시 만들기' : 'Kaggle T4로 손글씨 만들기'}</button>
    {!cap && !capError && <p role="status">Kaggle T4 서버 연결을 확인하고 있어요…</p>}
    {cap && !cap.kaggleDevEnabled && <p role="status">Kaggle T4가 이 개발 서버에서 꺼져 있어요. <button type="button" disabled={busy} onClick={async () => { try { setCap(await getHandwritingCapabilities()); setCapError(null); } catch (e) { setCapError(e.message || '서버에 연결하지 못했어요.'); } }}>서버 다시 확인</button></p>}
    {!cap?.kaggleDevEnabled && state.kaggleRequestId && <label className="memory__field">Kaggle 결과 ZIP 가져오기<input type="file" accept=".zip,application/zip" disabled={busy} onChange={importKaggleResult} /></label>}
    </details>
    {state.lines.length > 0 && <details><summary>생성한 줄 확인·수정</summary><ul>{state.lines.map((line, i) => <li key={i}>{line.blank ? '빈 줄' : <><label className="memory__field">{i + 1}번째 줄 · {line.status}<input disabled={busy} maxLength={30} value={line.pendingText ?? line.text} onChange={e => { save({ ...state, lines: state.lines.map((x, n) => n === i ? { ...x, pendingText: e.target.value, candidateImage: undefined, candidateText: undefined } : x) }); setPreview(null); }} /></label>{line.pendingText != null && line.pendingText !== line.text && <p>수정된 문장과 기존 이미지가 다릅니다. 편지 내용을 위 입력란에서 수정해 주세요.</p>}{line.image && <><label className="memory__field">이 줄 글씨 크기<input disabled={busy} type="range" min="70" max="130" value={Math.round((line.lineScale || 1) * 100)} onChange={e=>{save({...state,lines:state.lines.map((x,n)=>n===i?{...x,lineScale:Number(e.target.value)/100}:x)});setPreview(null);}} /></label><label className="memory__field">이 줄 오른쪽 이동<input disabled={busy} type="range" min="0" max="200" value={line.offsetX || 0} onChange={e=>{save({...state,lines:state.lines.map((x,n)=>n===i?{...x,offsetX:Number(e.target.value)}:x)});setPreview(null);}} /></label><label className="memory__field">이 줄 앞 간격<input disabled={busy} type="range" min="0" max="100" value={line.gapBefore || 0} onChange={e=>{save({...state,lines:state.lines.map((x,n)=>n===i?{...x,gapBefore:Number(e.target.value)}:x)});setPreview(null);}} /></label></>}</>}{line.image && <><p>현재 이미지</p><img className="memory__image" src={line.image} alt={`${i + 1}번째 생성 줄`} /></>}{line.candidateImage && <><p>새로 생성한 이미지 · {line.candidateText}</p><img className="memory__image" src={line.candidateImage} alt={`${i + 1}번째 새 생성 결과`} /><button type="button" disabled={busy} onClick={()=>{save({...state,lines:state.lines.map((x,n)=>n===i?acceptLineCandidate(x):x)});setPreview(null);}}>새 이미지 적용</button><button type="button" disabled={busy} onClick={()=>{save({...state,lines:state.lines.map((x,n)=>n===i?discardLineCandidate(x):x)});setPreview(null);}}>기존 이미지 유지</button></>}</li>)}</ul></details>}
    {completed > 0 && completed === count && <><section className="memory__paper-chooser" aria-label="편지지 선택"><div className="memory__paper-chooser-heading"><strong>편지지 고르기</strong><label className="memory__field">크기<select value={state.paperSize} onChange={e => updatePaper({ paperSize: e.target.value })}><option value="a5">A5 · 편지</option><option value="a4">A4 · 큰 편지</option><option value="postcard">엽서</option><option value="auto">내용에 맞게</option></select></label></div><div className="memory__paper-options">{[['white','흰색'],['ivory','아이보리'],['lined','줄 편지지']].map(([design,label]) => <button key={design} type="button" className="memory__paper-option" aria-pressed={state.paperDesign === design} onClick={() => updatePaper({ paperDesign: design })}><span className={`memory__paper-sample memory__paper-sample--${design}`} aria-hidden="true"><i /></span><span>{label}</span></button>)}</div><div className="memory__paper-actions"><button type="button" className="memory__secondary" disabled={!preview} onClick={() => setCropPaper(true)}>{state.paperCrop ? '자르기 다시 조정' : '편지지 자르기'}</button>{state.paperCrop && <button type="button" className="memory__secondary" onClick={() => updatePaper({ paperCrop: null })}>자르기 초기화</button>}</div>{cropPaper && preview?.[pageIndex] && <ImageCrop file={{ name: '편지 미리보기', type: 'image/png', data: preview[pageIndex].data }} requireSelection selectionMessage="남길 편지지 영역을 드래그해 선택해 주세요." title="편지지 자르기" instructions="미리보기에서 남길 영역을 드래그하세요. 선택한 크기는 모든 다운로드 이미지에 반영돼요." hideAdjustments onCancel={() => setCropPaper(false)} onApply={(_file, area) => applyPaperCrop(area)} />}<p>선택하면 미리보기에 바로 반영돼요.</p></section><p>글씨 크기와 간격도 AI를 다시 호출하지 않고 조정할 수 있어요. 이 편지지 디자인은 내려받을 이미지에 적용돼요.</p><details><summary>편지 배치와 다운로드 설정</summary>{[['fontHeight','글씨 크기',40,100],['lineGap','줄 간격',10,100],['marginX','좌우 여백',40,200],['marginY','상하 여백',40,200],['paragraphGap','문단 간격',10,120]].map(([key,label,min,max]) => <label className="memory__field" key={key}>{label}<input type="range" min={min} max={max} value={state[key]} onChange={e => { save({ ...state, [key]: Number(e.target.value) }); setPreview(null); }} /></label>)}<button type="button" onClick={() => { save({ ...state, fontHeight: 68, lineGap: 36, marginX: 100, marginY: 100, paragraphGap: 40 }); setPreview(null); }}>배치 초기화</button></details><button type="button" disabled={state.lines.some(x => x.pendingText != null && x.pendingText !== x.text)} onClick={render}>편지 미리보기 갱신</button></>}
    {preview && <><p>{pageIndex + 1} / {preview.length}쪽</p>{preview[pageIndex].reduced && <p>긴 줄을 편지지에 맞추기 위해 축소했어요.</p>}<img className="memory__image" src={preview[pageIndex].data} alt="완성된 손글씨 편지" /><button type="button" disabled={pageIndex === 0} onClick={() => setPageIndex(pageIndex - 1)}>이전 쪽</button><button type="button" disabled={pageIndex === preview.length - 1} onClick={() => setPageIndex(pageIndex + 1)}>다음 쪽</button><p>원본 글씨 기준 추정 해상도: {preview[pageIndex].minSourceDpi ? `최저 약 ${preview[pageIndex].minSourceDpi} DPI` : '확인 불가'}. 편지지 크기로 출력할 때의 추정치이며 이미지 확대가 원본 해상도를 높이지는 않아요.{preview[pageIndex].minSourceDpi && preview[pageIndex].minSourceDpi < 150 ? ' 인쇄 전 작은 글씨를 확인해 주세요.' : ''}</p><button type="button" className="memory__primary memory__apply-letter" onClick={() => onApply(preview.map(({name,type,data,transparentData}) => ({name,type,data,transparentData})), { targetText: state.lines.map(x => x.blank ? '' : x.text).join('\n'), source: 'ai-generated' })}>확인 후 서간집에 적용</button></>}
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
