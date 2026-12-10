import { useEffect, useState } from 'react';
import { readFile } from './draft.js';
import { generateHandwritingLine, getHandwritingCapabilities } from '../../api/handwritingEruku.api.js';
import { composeHandwritingPages, LETTER_MAX_LINES, splitHandwritingLetter } from './handwritingLetter.js';
import ImageCrop from './ImageCrop.jsx';

const initial = { text: '', style: '', reference: null, lines: [], fontHeight: 68, lineGap: 36, margin: 100, marginX: 100, marginY: 100, paragraphGap: 40, paperSize: 'a5', paperDesign: 'white' };
export default function HandwritingLetter({ draft, onChange, onApply }) {
  const [state, setState] = useState(() => ({ ...initial, ...draft, lines: (draft?.lines || []).map(line => line.status === '생성 중' ? { ...line, status: line.image ? '완료' : '대기' } : line) }));
  const [cap, setCap] = useState(null), [busy, setBusy] = useState(false), [ocrConsent, setOcrConsent] = useState(false), [testConsent, setTestConsent] = useState(false);
  const [error, setError] = useState(''), [preview, setPreview] = useState(null);
  const [crop, setCrop] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  useEffect(() => { getHandwritingCapabilities().then(setCap).catch(() => setError('서비스 설정을 확인하지 못했어요.')); }, []);
  const save = value => { setState(value); onChange(value); };
  const invalidate = patch => { if (state.lines.some(x => x.image) && !window.confirm('변경하면 생성한 줄이 지워집니다. 계속할까요?')) return false; save({ ...state, ...patch, lines: [] }); setPreview(null); setTestConsent(false); return true; };
  const plan = splitHandwritingLetter(state.text);
  const count = plan.filter(x => !x.blank).length;
  const run = async () => {
    if (busy) return;
    if (state.lines.some(x => x.pendingText != null && x.pendingText !== x.text)) return setError('수정한 줄을 먼저 다시 생성해 주세요.');
    if (!state.reference || !count || count > LETTER_MAX_LINES) return setError(`사진과 편지 내용을 확인해 주세요. 생성할 줄은 최대 ${LETTER_MAX_LINES}줄이에요.`);
    if (!state.style && (!cap?.ocrEnabled || !ocrConsent)) return setError('원본 문장을 입력하거나 자동 인식에 동의해 주세요.');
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
      const next = { ...state, lines: state.lines.map((x, n) => n === index ? { ...x, text: target, pendingText: undefined, image: result.image, status: '완료' } : x) };
      save(next); setPreview(await composeHandwritingPages(next.lines, next));
    } catch (e) { setError(`${e.message || '다시 생성하지 못했어요.'} 기존 이미지는 보존됩니다.`); }
    finally { setBusy(false); }
  };
  const completed = state.lines.filter(x => x.image).length;
  return <section className="memory__card"><h3>여러 줄 손글씨 편지</h3>
    <p>손글씨 사진과 편지를 입력하면 한 줄씩 생성합니다. 최대 {LETTER_MAX_LINES}줄이며, 빈 줄은 생성 횟수에 포함되지 않아요.</p>
    {cap?.publicTest && <p>개인정보 없는 시험 자료만 사용하세요. 사진과 문장은 외부 공개 서버로 전송됩니다.</p>}
    <label className="memory__field">참조 사진<input type="file" accept="image/png,image/jpeg" disabled={busy} onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; if (!['image/png', 'image/jpeg'].includes(f.type) || f.size > 10485760) return setError('10MB 이하 PNG 또는 JPG를 선택해 주세요.'); const reference = await readFile(f); if (invalidate({ reference, style: '' })) setOcrConsent(false); }} /></label>
    {state.reference && <><img className="memory__image" src={state.reference.data} alt="손글씨 참조" /><button type="button" disabled={busy} onClick={() => setCrop(true)}>선택 사항: 한 줄 자르기</button>{crop && <ImageCrop file={state.reference} requireSelection onCancel={() => setCrop(false)} onApply={reference => { if (invalidate({ reference, style: '' })) setOcrConsent(false); setCrop(false); }} />}</>}
    <label className="memory__field">편지 내용<textarea disabled={busy} maxLength={500} value={state.text} onChange={e => invalidate({ text: e.target.value })} /></label>
    <p>{Array.from(state.text).length}자 · 생성 {count}줄 · AI 호출 최대 {count}회</p>
    <details><summary>분할된 줄 확인</summary><ol>{plan.map((line, i) => <li key={i}>{line.blank ? '(빈 줄)' : line.text}</li>)}</ol></details>
    <label className="memory__field">참조 사진에 적힌 문장 (자동 인식 또는 직접 입력)<input disabled={busy} maxLength={100} value={state.style} onChange={e => invalidate({ style: e.target.value })} /></label>
    {!state.style && cap?.ocrEnabled && <label><input type="checkbox" disabled={busy} checked={ocrConsent} onChange={e => setOcrConsent(e.target.checked)} /> 원본 사진을 CLOVA OCR에 전송하는 데 동의합니다. 비용이 발생할 수 있습니다.</label>}
    {cap?.publicTest && <label><input type="checkbox" disabled={busy} checked={testConsent} onChange={e => setTestConsent(e.target.checked)} /> 개인정보가 없는 시험 자료입니다.</label>}
    <button type="button" className="memory__primary" disabled={busy || !cap?.authorized} onClick={run}>{busy ? `생성 중 (${completed}/${count}줄)` : completed ? '남은 줄 이어서 생성' : '편지 변환하기'}</button>
    {state.lines.length > 0 && <ul>{state.lines.map((line, i) => <li key={i}>{line.blank ? '빈 줄' : <><label className="memory__field">{i + 1}번째 줄 · {line.status}<input disabled={busy} maxLength={30} value={line.pendingText ?? line.text} onChange={e => { save({ ...state, lines: state.lines.map((x, n) => n === i ? { ...x, pendingText: e.target.value } : x) }); setPreview(null); }} /></label>{line.pendingText != null && line.pendingText !== line.text && <p>수정된 문장과 기존 이미지가 다릅니다. 다시 생성해 주세요.</p>}<button type="button" disabled={busy} onClick={() => regenerate(i)}>이 줄만 다시 생성</button></>}{line.image && <img className="memory__image" src={line.image} alt={`${i + 1}번째 생성 줄`} />}</li>)}</ul>}
    {completed > 0 && completed === count && <><p>글씨 크기와 간격은 AI를 다시 호출하지 않고 바꿀 수 있어요.</p><label className="memory__field">편지지 크기<select value={state.paperSize} onChange={e => { save({ ...state, paperSize: e.target.value }); setPreview(null); }}><option value="a5">A5 (148 × 210mm)</option><option value="a4">A4 (210 × 297mm)</option><option value="postcard">엽서 (100 × 148mm)</option><option value="auto">내용에 맞게</option></select></label><label className="memory__field">편지지 디자인<select value={state.paperDesign} onChange={e => { save({ ...state, paperDesign: e.target.value }); setPreview(null); }}><option value="white">흰색</option><option value="ivory">아이보리</option><option value="lined">줄 편지지</option></select></label>{[['fontHeight','글씨 크기',40,100],['lineGap','줄 간격',10,100],['marginX','좌우 여백',40,200],['marginY','상하 여백',40,200],['paragraphGap','문단 간격',10,120]].map(([key,label,min,max]) => <label className="memory__field" key={key}>{label}<input type="range" min={min} max={max} value={state[key]} onChange={e => { save({ ...state, [key]: Number(e.target.value) }); setPreview(null); }} /></label>)}<button type="button" onClick={() => { save({ ...state, fontHeight: 68, lineGap: 36, marginX: 100, marginY: 100, paragraphGap: 40 }); setPreview(null); }}>배치 초기화</button><button type="button" disabled={state.lines.some(x => x.pendingText != null && x.pendingText !== x.text)} onClick={render}>편지 미리보기 갱신</button></>}
    {preview && <><p>{pageIndex + 1} / {preview.length}쪽</p>{preview[pageIndex].reduced && <p>긴 줄을 편지지에 맞추기 위해 축소했어요.</p>}<img className="memory__image" src={preview[pageIndex].data} alt="완성된 손글씨 편지" /><button type="button" disabled={pageIndex === 0} onClick={() => setPageIndex(pageIndex - 1)}>이전 쪽</button><button type="button" disabled={pageIndex === preview.length - 1} onClick={() => setPageIndex(pageIndex + 1)}>다음 쪽</button><div className="memory__row"><a href={preview[pageIndex].data} download={`편지-${pageIndex + 1}.png`}>편지지 PNG</a><a href={preview[pageIndex].compact} download={`편지-내용-${pageIndex + 1}.png`}>내용 중심 PNG</a><a href={preview[pageIndex].transparent} download={`손글씨-${pageIndex + 1}.png`}>투명 배경 PNG</a></div><p>원본 생성 이미지의 해상도에 따라 인쇄 품질이 낮을 수 있어요.</p><button type="button" onClick={() => onApply(preview.map(({name,type,data}) => ({name,type,data})), { targetText: state.lines.map(x => x.blank ? '' : x.text).join('\n'), source: 'ai-generated' })}>확인 후 서간집에 적용</button></>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
