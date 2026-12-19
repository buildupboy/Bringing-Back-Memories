import { useEffect, useState } from 'react';
import { readFile } from './draft.js';
import { generateHandwritingLine, getHandwritingCapabilities } from '../../api/handwritingEruku.api.js';
import { recognizeLetterImage } from '../../api/letterOcr.api.js';
import { acceptLineCandidate, composeHandwritingPages, discardLineCandidate, LETTER_MAX_LINES, lineCandidate, splitHandwritingLetter } from './handwritingLetter.js';
import ImageCrop from './ImageCrop.jsx';

const initial = { text: '', style: '', reference: null, lines: [], fontHeight: 68, lineGap: 36, margin: 100, marginX: 100, marginY: 100, paragraphGap: 40, paperSize: 'a5', paperDesign: 'white' };
export default function HandwritingLetter({ draft, initialText = '', initialReference = null, referenceOptions = [], onChange, onApply }) {
  const [state, setState] = useState(() => ({ ...initial, text: initialText, reference: initialReference, ...draft, ...(draft && !draft.lines?.length && initialText ? { text: initialText } : {}), lines: (draft?.lines || []).map(line => line.status === '생성 중' ? { ...line, status: line.image ? '완료' : '대기' } : line) }));
  const [cap, setCap] = useState(null), [capError, setCapError] = useState(null), [busy, setBusy] = useState(false), [ocrConsent, setOcrConsent] = useState(false), [testConsent, setTestConsent] = useState(false);
  const [error, setError] = useState(''), [preview, setPreview] = useState(null);
  const [crop, setCrop] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  useEffect(() => { let active = true; getHandwritingCapabilities().then(value => { if (active) setCap(value); }).catch(e => { if (active) setCapError(e.status === 401 || e.status === 403 ? '로그인 또는 사용 권한을 확인해 주세요.' : '서비스 설정을 확인하지 못했어요. 연결을 확인하고 다시 열어 주세요.'); }); return () => { active = false; }; }, []);
  const save = value => { setState(value); onChange(value); };
  const invalidate = patch => { if (state.lines.some(x => x.image) && !window.confirm('변경하면 생성한 줄이 지워집니다. 계속할까요?')) return false; save({ ...state, ...patch, lines: [] }); setPreview(null); setTestConsent(false); return true; };
  const plan = splitHandwritingLetter(state.text);
  const count = plan.filter(x => !x.blank).length;
  const recognizeReference = async () => {
    if (!state.reference || !ocrConsent || busy) return;
    setBusy(true); setError('');
    try {
      const blob = await (await fetch(state.reference.data)).blob();
      const result = await recognizeLetterImage(blob);
      if (!result.text?.trim()) throw new Error('사진에서 글을 읽지 못했어요. 직접 입력해 주세요.');
      if (result.text.trim().length > 100) throw new Error('읽은 문장이 너무 길어요. 참고할 한 줄을 직접 입력해 주세요.');
      invalidate({ style: result.text.trim() });
    } catch (e) { setError(e.message || '사진의 글을 읽지 못했어요. 직접 입력해 주세요.'); }
    finally { setBusy(false); }
  };
  const run = async () => {
    if (busy) return;
    if (state.lines.some(x => x.pendingText != null && x.pendingText !== x.text)) return setError('수정한 줄을 먼저 다시 생성해 주세요.');
    if (!state.reference || !count || count > LETTER_MAX_LINES) return setError(`사진과 편지 내용을 확인해 주세요. 생성할 줄은 최대 ${LETTER_MAX_LINES}줄이에요.`);
    if (!state.style.trim()) return setError('‘참고 사진의 글 확인’을 열어 사진에 적힌 문장을 확인해 주세요.');
    if (cap?.publicTest && !testConsent) return setError('개인정보 없는 시험 자료인지 확인해 주세요.');
    setBusy(true); setError('');
    let current = { ...state, lines: state.lines.length ? state.lines.map(x => ({ ...x, status: x.image ? '완료' : '대기' })) : plan.map(x => ({ ...x, status: x.blank ? '빈 줄' : '대기' })) };
    save(current);
    try {
      for (let i = 0; i < current.lines.length; i++) {
        const line = current.lines[i]; if (line.blank || line.image) continue;
        current = { ...current, lines: current.lines.map((x, n) => n === i ? { ...x, status: '생성 중' } : x) }; save(current);
        try {
          const result = await generateHandwritingLine({ image: current.reference.data, targetText: line.text.trim(), styleText: current.style, ocrConsent, publicTestConsent: testConsent });
          current = { ...current, style: result.styleText || current.style, lines: current.lines.map((x, n) => n === i ? { ...x, status: '완료', image: result.image } : x) }; save(current);
        } catch (e) {
          current = { ...current, lines: current.lines.map((x, n) => n === i ? { ...x, status: /QUOTA|LIMIT/.test(e.code || '') ? '사용량 제한' : '실패' } : x) }; save(current);
          throw e;
        }
      }
      const image = await composeHandwritingPages(current.lines, current); setPreview(image); setPageIndex(0);
    } catch (e) { setError(`${e.message || '생성하지 못했어요.'} 완료된 줄은 보존됩니다. 다시 시작하면 남은 줄부터 생성해요.`); }
    finally { setBusy(false); }
  };
  const render = async () => { try { setPreview(await composeHandwritingPages(state.lines, state)); setPageIndex(0); setError(''); } catch (e) { setError(e.message); } };
  const regenerate = async index => {
    const line = state.lines[index], target = (line.pendingText ?? line.text).trim();
    if (!target || Array.from(target).length > 30) return setError('수정할 줄은 1~30자로 입력해 주세요.');
    if (!state.style || !state.reference || (cap?.publicTest && !testConsent)) return setError('참조 문장과 시험 자료 확인을 확인해 주세요.');
    setBusy(true); setError('');
    try {
      const result = await generateHandwritingLine({ image: state.reference.data, targetText: target, styleText: state.style, publicTestConsent: testConsent });
      const next = { ...state, lines: state.lines.map((x, n) => n === index ? lineCandidate(x, result.image, target) : x) };
      save(next); setPreview(null);
    } catch (e) { setError(`${e.message || '다시 생성하지 못했어요.'} 기존 이미지는 보존됩니다.`); }
    finally { setBusy(false); }
  };
  const completed = state.lines.filter(x => x.image).length;
  return <section className="memory__card"><h3>손글씨로 편지 만들기</h3>
    <p>참고할 손글씨와 편지 내용을 선택해 주세요.</p>
    <p role="status">{capError || (!cap ? '손글씨 서비스 설정을 확인하고 있어요…' : !cap.authorized ? '이 계정에는 손글씨 서비스 사용 권한이 없어요.' : !cap.configured ? '손글씨 서비스가 아직 준비되지 않았어요.' : '손글씨 생성 설정이 준비되어 있어요. 실제 생성 가능 여부는 요청할 때 확인해요.')}</p>
    <p>생성할 때 참고 사진과 편지 내용이 손글씨 생성 서비스로 전송돼요.</p>
    {cap?.publicTest && <p>개인정보 없는 시험 자료만 사용하세요. 사진과 문장은 외부 공개 서버로 전송됩니다.</p>}
    {referenceOptions.length > 0 && <label className="memory__field">모아 둔 사진에서 참고할 손글씨 선택<select disabled={busy} defaultValue="" onChange={e=>{const selected=referenceOptions.find(option=>option.id===e.target.value);if(selected && invalidate({reference:selected.file,style:''}))setOcrConsent(false);e.target.value='';}}><option value="">사진 선택하기</option>{referenceOptions.map(option=><option key={option.id} value={option.id}>{option.label}</option>)}</select></label>}
    <label className="memory__field">참고할 사진 직접 선택<input type="file" accept="image/png,image/jpeg" disabled={busy} onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; if (!['image/png', 'image/jpeg'].includes(f.type) || f.size > 10485760) return setError('10MB 이하 PNG 또는 JPG를 선택해 주세요.'); const reference = await readFile(f); if (invalidate({ reference, style: '' })) setOcrConsent(false); }} /></label>
    {state.reference && <><img className="memory__image" src={state.reference.data} alt="손글씨 참조" /><details><summary>참고 사진 영역 조절</summary><button type="button" disabled={busy} onClick={() => setCrop(true)}>사진에서 한 줄 선택</button>{crop && <ImageCrop file={state.reference} requireSelection onCancel={() => setCrop(false)} onApply={reference => { if (invalidate({ reference, style: '' })) setOcrConsent(false); setCrop(false); }} />}</details></>}
    {initialText && initialText !== state.text && <p role="status">작성한 편지와 손글씨 생성창의 내용이 달라요. <button type="button" disabled={busy} onClick={() => invalidate({text:initialText})}>작성한 글 가져오기</button></p>}
    <label className="memory__field">편지 내용<textarea disabled={busy} maxLength={1000} value={state.text} onChange={e => invalidate({ text: e.target.value })} /></label>
    <details><summary>생성 전 세부 정보</summary><p>{Array.from(state.text).length}자 · 생성 {count}줄 · 최대 {LETTER_MAX_LINES}줄 · AI 호출 최대 {count}회</p><ol>{plan.map((line, i) => <li key={i}>{line.blank ? '(빈 줄)' : line.text}{line.forcedSplit && <small> · 긴 단어를 나누었어요. 줄을 확인해 주세요.</small>}</li>)}</ol></details>
    {state.reference && <details open={!cap?.ocrEnabled || undefined}><summary>참고 사진의 글 확인</summary><p>사진에 적힌 문장을 확인하면 필체를 더 정확히 참고할 수 있어요.</p><label className="memory__field">참조 사진에 적힌 문장 (자동 인식 또는 직접 입력)<input disabled={busy} maxLength={100} value={state.style} onChange={e => invalidate({ style: e.target.value })} /></label>
    {cap?.ocrEnabled && <><label><input type="checkbox" disabled={busy} checked={ocrConsent} onChange={e => setOcrConsent(e.target.checked)} /> 원본 사진을 CLOVA OCR에 전송하는 데 동의합니다. 비용이 발생할 수 있습니다.</label><button type="button" disabled={busy || !ocrConsent} onClick={recognizeReference}>사진의 글 읽기</button><p>읽은 문장을 확인하고 필요하면 수정한 뒤 손글씨로 만들어 주세요.</p></>}</details>}
    {cap?.publicTest && <label><input type="checkbox" disabled={busy} checked={testConsent} onChange={e => setTestConsent(e.target.checked)} /> 개인정보가 없는 시험 자료입니다.</label>}
    <button type="button" className="memory__primary" disabled={busy || !cap?.authorized || !cap?.configured} onClick={run}>{busy ? `생성 중 (${completed}/${count}줄)` : completed ? '남은 줄 이어서 생성' : '손글씨로 만들기'}</button>
    {state.lines.length > 0 && <details><summary>생성한 줄 확인·수정</summary><ul>{state.lines.map((line, i) => <li key={i}>{line.blank ? '빈 줄' : <><label className="memory__field">{i + 1}번째 줄 · {line.status}<input disabled={busy} maxLength={30} value={line.pendingText ?? line.text} onChange={e => { save({ ...state, lines: state.lines.map((x, n) => n === i ? { ...x, pendingText: e.target.value, candidateImage: undefined, candidateText: undefined } : x) }); setPreview(null); }} /></label>{line.pendingText != null && line.pendingText !== line.text && <p>수정된 문장과 기존 이미지가 다릅니다. 다시 생성해 주세요.</p>}<button type="button" disabled={busy} onClick={() => regenerate(i)}>이 줄만 다시 생성</button>{line.image && <><label className="memory__field">이 줄 글씨 크기<input disabled={busy} type="range" min="70" max="130" value={Math.round((line.lineScale || 1) * 100)} onChange={e=>{save({...state,lines:state.lines.map((x,n)=>n===i?{...x,lineScale:Number(e.target.value)/100}:x)});setPreview(null);}} /></label><label className="memory__field">이 줄 오른쪽 이동<input disabled={busy} type="range" min="0" max="200" value={line.offsetX || 0} onChange={e=>{save({...state,lines:state.lines.map((x,n)=>n===i?{...x,offsetX:Number(e.target.value)}:x)});setPreview(null);}} /></label><label className="memory__field">이 줄 앞 간격<input disabled={busy} type="range" min="0" max="100" value={line.gapBefore || 0} onChange={e=>{save({...state,lines:state.lines.map((x,n)=>n===i?{...x,gapBefore:Number(e.target.value)}:x)});setPreview(null);}} /></label></>}</>}{line.image && <><p>현재 이미지</p><img className="memory__image" src={line.image} alt={`${i + 1}번째 생성 줄`} /></>}{line.candidateImage && <><p>새로 생성한 이미지 · {line.candidateText}</p><img className="memory__image" src={line.candidateImage} alt={`${i + 1}번째 새 생성 결과`} /><button type="button" disabled={busy} onClick={()=>{save({...state,lines:state.lines.map((x,n)=>n===i?acceptLineCandidate(x):x)});setPreview(null);}}>새 이미지 적용</button><button type="button" disabled={busy} onClick={()=>{save({...state,lines:state.lines.map((x,n)=>n===i?discardLineCandidate(x):x)});setPreview(null);}}>기존 이미지 유지</button></>}</li>)}</ul></details>}
    {completed > 0 && completed === count && <><p>글씨 크기와 간격은 AI를 다시 호출하지 않고 바꿀 수 있어요. 여기서 고른 편지지 디자인은 내려받을 이미지에 적용되며, 책에는 꾸미기 단계의 편지지가 적용돼요.</p><details><summary>편지 배치와 다운로드 설정</summary><label className="memory__field">편지지 크기<select value={state.paperSize} onChange={e => { save({ ...state, paperSize: e.target.value }); setPreview(null); }}><option value="a5">A5 (148 × 210mm)</option><option value="a4">A4 (210 × 297mm)</option><option value="postcard">엽서 (100 × 148mm)</option><option value="auto">내용에 맞게</option></select></label><label className="memory__field">편지지 디자인<select value={state.paperDesign} onChange={e => { save({ ...state, paperDesign: e.target.value }); setPreview(null); }}><option value="white">흰색</option><option value="ivory">아이보리</option><option value="lined">줄 편지지</option></select></label>{[['fontHeight','글씨 크기',40,100],['lineGap','줄 간격',10,100],['marginX','좌우 여백',40,200],['marginY','상하 여백',40,200],['paragraphGap','문단 간격',10,120]].map(([key,label,min,max]) => <label className="memory__field" key={key}>{label}<input type="range" min={min} max={max} value={state[key]} onChange={e => { save({ ...state, [key]: Number(e.target.value) }); setPreview(null); }} /></label>)}<button type="button" onClick={() => { save({ ...state, fontHeight: 68, lineGap: 36, marginX: 100, marginY: 100, paragraphGap: 40 }); setPreview(null); }}>배치 초기화</button></details><button type="button" disabled={state.lines.some(x => x.pendingText != null && x.pendingText !== x.text)} onClick={render}>편지 미리보기 갱신</button></>}
    {preview && <><p>{pageIndex + 1} / {preview.length}쪽</p>{preview[pageIndex].reduced && <p>긴 줄을 편지지에 맞추기 위해 축소했어요.</p>}<img className="memory__image" src={preview[pageIndex].data} alt="완성된 손글씨 편지" /><button type="button" disabled={pageIndex === 0} onClick={() => setPageIndex(pageIndex - 1)}>이전 쪽</button><button type="button" disabled={pageIndex === preview.length - 1} onClick={() => setPageIndex(pageIndex + 1)}>다음 쪽</button><div className="memory__row"><a href={preview[pageIndex].data} download={`편지-${pageIndex + 1}.png`}>편지지 PNG</a><a href={preview[pageIndex].compact} download={`편지-내용-${pageIndex + 1}.png`}>내용 중심 PNG</a><a href={preview[pageIndex].transparent} download={`손글씨-${pageIndex + 1}.png`}>투명 배경 PNG</a></div><p>원본 글씨 기준 추정 해상도: {preview[pageIndex].minSourceDpi ? `최저 약 ${preview[pageIndex].minSourceDpi} DPI` : '확인 불가'}. 편지지 크기로 출력할 때의 추정치이며 이미지 확대가 원본 해상도를 높이지는 않아요.{preview[pageIndex].minSourceDpi && preview[pageIndex].minSourceDpi < 150 ? ' 인쇄 전 작은 글씨를 확인해 주세요.' : ''}</p><button type="button" onClick={() => onApply(preview.map(({name,type,data,transparentData}) => ({name,type,data,transparentData})), { targetText: state.lines.map(x => x.blank ? '' : x.text).join('\n'), source: 'ai-generated' })}>확인 후 서간집에 적용</button></>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
