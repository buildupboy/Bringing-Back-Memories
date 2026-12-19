import { useEffect, useMemo, useRef, useState } from 'react';
import { zipSync, strToU8 } from 'fflate';
import { client } from '../../api/client.js';
import { recognizeLetterImage } from '../../api/letterOcr.api.js';
import { readFile } from '../memories/draft.js';
import ImageCrop from '../memories/ImageCrop.jsx';
import HandwritingSamples from '../memories/HandwritingSamples.jsx';
import HandwritingLineMvp, { HandwritingColabExperiment } from '../memories/HandwritingLineMvp.jsx';
import '../../components/common/ui.css';
import './Labs.css';

const DEFAULT = '가나다라마바사아자차카타파하거너더러머버서어저처커터퍼허고노';
const syllables = text => [...new Set(Array.from(text.normalize('NFC')).filter(c => c >= '가' && c <= '힣'))];
export default function Labs() {
  const [allowed, setAllowed] = useState(null), [reference, setReference] = useState(null), [crop, setCrop] = useState(false), [style, setStyle] = useState('');
  const [target, setTarget] = useState(DEFAULT), [method, setMethod] = useState('single'), [glyphs, setGlyphs] = useState([]), [font, setFont] = useState(null), [error, setError] = useState('');
  const [preview, setPreview] = useState('가나다라마바사'), [fontSize, setFontSize] = useState(48), [spacing, setSpacing] = useState(0), [lineHeight, setLineHeight] = useState(1.5), [busy, setBusy] = useState(false);
  const [localFont, setLocalFont] = useState(null), [localMeta, setLocalMeta] = useState(null), [localPreview, setLocalPreview] = useState('사랑하는 너에게\n오늘도 좋은 하루 보내');
  const activeFace = useRef(null);
  const localFace = useRef(null);
  const chars = useMemo(() => syllables(target), [target]);
  const unsupported = font ? [...new Set(Array.from(preview.normalize('NFC')).filter(c => !/\s/u.test(c) && !font.characters.includes(c)))] : [];
  useEffect(() => { client.get('/labs/access').then(r => setAllowed(r.allowed)).catch(() => setAllowed(false)); }, []);
  useEffect(() => () => { if (activeFace.current) document.fonts.delete(activeFace.current); if (localFace.current) document.fonts.delete(localFace.current); }, []);
  const download = (blob, name) => { const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000); };
  const prepareLine = async label => { try { if (!reference?.data.startsWith('data:image/png;base64,') || !style.trim() || !/^[가-힣]$/u.test(label)) throw Error('PNG 참조 사진과 참조 문장, 한글 한 글자를 확인해 주세요.'); const bytes = new Uint8Array(await (await fetch(reference.data)).arrayBuffer()); const zip = zipSync({ 'reference.png': bytes, 'request.json': strToU8(JSON.stringify({styleText: style.trim(), lines:[label]})) }); download(new Blob([zip], {type:'application/zip'}), `re-font-${label}.zip`); setError(''); } catch (e) { setError(e.message); } };
  const prepare = async () => { try {
    if (!reference || !style.trim() || !chars.length || chars.length > 50) throw Error('참조 사진과 참조 문장, 한글 1~50개를 입력해 주세요.');
    if (!reference.data.startsWith('data:image/png;base64,')) throw Error('실험 요청은 PNG 참조 이미지를 사용해 주세요.');
    const chunks = (values, size) => Array.from({length: Math.ceil(values.length / size)}, (_, i) => values.slice(i * size, (i + 1) * size));
    const lines = method === 'single' ? chars : chunks(chars, method === 'spaces' ? 15 : 30).map(group => group.join(method === 'spaces' ? ' ' : ''));
    const bytes = new Uint8Array(await (await fetch(reference.data)).arrayBuffer());
    const batches = chunks(lines, 20); const entries = {};
    batches.forEach((batch, i) => { const prefix = batches.length === 1 ? '' : `batch-${String(i + 1).padStart(2, '0')}/`; entries[`${prefix}reference.png`] = bytes; entries[`${prefix}request.json`] = strToU8(JSON.stringify({ styleText: style.trim(), lines: batch }, null, 2)); });
    const zip = zipSync(entries);
    download(new Blob([zip], { type: 'application/zip' }), 're-font-lab-request.zip'); setError('');
  } catch(e) { setError(e.message); } };
  const build = async () => { try {
    setBusy(true); setError(''); const out = await client.post('/labs/font', { glyphs }, { timeout: 65000 });
    const face = new FontFace('RELabFont', `url(data:font/woff2;base64,${out.woff2})`); await face.load(); if (activeFace.current) document.fonts.delete(activeFace.current); document.fonts.add(face); activeFace.current = face; setFont(out);
  } catch(e) { setError(e.message); } finally { setBusy(false); } };
  if (allowed === null) return <section className="page">권한을 확인하고 있어요.</section>;
  if (!allowed) return <section className="page"><h1>실험실</h1><p>이 실험실은 개발자 계정만 이용할 수 있어요.</p></section>;
  return <section className="page labs"><h1 className="page__title">RE 실험실</h1>
    <section className="card"><h2>개인 손글씨 폰트 제작</h2><p>개인정보가 없는 시험 자료만 사용하세요. 폰트는 확인한 글자만 지원합니다.</p>
      <label>참조 필체 사진<input type="file" accept="image/png,image/jpeg" onChange={async e => { const f=e.target.files?.[0]; if(f) { setReference(await readFile(f)); setStyle(''); } }} /></label>
      {reference && <><img src={reference.data} alt="참조 필체" style={{maxWidth:'100%'}} /><button type="button" onClick={()=>setCrop(true)}>한 줄 선택</button>{crop && <ImageCrop file={reference} requireSelection onCancel={()=>setCrop(false)} onApply={f=>{setReference(f);setStyle('');setCrop(false);}} />}
        <button type="button" onClick={async()=>{if(!window.confirm('원본 이미지를 CLOVA OCR에 전송합니다. 비용이 발생할 수 있습니다. 계속할까요?'))return;try{const b=await (await fetch(reference.data)).blob();const result=await recognizeLetterImage(b);setStyle(result.text||'');}catch(e){setError(e.message);}}}>참조 문장 인식</button></>}
      <label className="field">참조 문장<input value={style} maxLength={100} onChange={e=>setStyle(e.target.value)} /></label>
      <label className="field">만들 글자 또는 편지 원문<textarea value={target} onChange={e=>setTarget(e.target.value)} /></label><p>중복을 제외한 한글 {chars.length}자: {chars.join(' ')}</p><button type="button" onClick={()=>setTarget(DEFAULT)}>기본 시험 글자</button>
      <label>생성 방식<select value={method} onChange={e=>setMethod(e.target.value)}><option value="single">한 글자씩</option><option value="spaces">공백으로 구분</option><option value="joined">공백 없이</option></select></label><button type="button" onClick={prepare}>개인 시험 요청 ZIP 준비</button>
      <p>GPU 생성은 개발자 개인의 비공개 Kaggle 실험에서 공식 CLI로 실행합니다. 요청 ZIP은 여기서 자동 실행되지 않아요. 생성 결과에서 한 글자씩 확인한 PNG만 아래에 추가하세요.</p>
    </section>
    <section className="card"><h2>글자 이미지 확인</h2><label>한 글자 PNG 추가<input type="file" accept="image/png" multiple onChange={async e=>{const files=[...e.target.files]; const items=await Promise.all(files.map(async f=>({label:/^[가-힣]\.png$/u.test(f.name)?f.name[0]:'',image:(await readFile(f)).data})));setGlyphs(g=>[...g,...items]);setFont(null);e.target.value='';}} /></label>
      {glyphs.map((g,i)=><div className="labs__glyph" key={i}><img src={g.image} alt={`${i+1}번째 글자 이미지`}/><label>대응 글자<input maxLength={1} value={g.label} onChange={e=>{setGlyphs(items=>items.map((v,n)=>n===i?{...v,label:e.target.value}:v));setFont(null);}} /></label><div><button type="button" onClick={()=>prepareLine(g.label)}>재생성 요청</button><button type="button" onClick={()=>{setGlyphs(items=>items.filter((_,n)=>n!==i));setFont(null);}}>제외</button></div></div>)}
      <p>이미지와 문자가 정확히 맞는지 확인한 뒤 제작하세요. 개별 재생성은 Kaggle 개인 실험에서 다시 실행합니다.</p><button type="button" disabled={busy||!glyphs.length} onClick={build}>{busy?'폰트 제작 중…':'TTF·WOFF2 제작'}</button></section>
    {font && <section className="card"><h2>폰트 시험</h2><p>지원 글자: {font.characters.split('').join(' ')}</p><p>지원하지 않는 글자: {unsupported.join(' ')||'없음'}</p><textarea value={preview} onChange={e=>setPreview(e.target.value)} /><label>크기<input type="range" min="16" max="120" value={fontSize} onChange={e=>setFontSize(Number(e.target.value))} /></label><label>자간<input type="range" min="-5" max="20" value={spacing} onChange={e=>setSpacing(Number(e.target.value))} /></label><label>줄 간격<input type="range" min="1" max="3" step="0.1" value={lineHeight} onChange={e=>setLineHeight(Number(e.target.value))} /></label><p className="labs__preview" style={{fontFamily:'RELabFont, sans-serif',fontSize,letterSpacing:spacing,lineHeight,whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{preview}</p><button type="button" onClick={()=>download(new Blob([Uint8Array.from(atob(font.ttf),c=>c.charCodeAt(0))],{type:'font/ttf'}),'re-personal-font.ttf')}>TTF 다운로드</button><button type="button" onClick={()=>download(new Blob([Uint8Array.from(atob(font.woff2),c=>c.charCodeAt(0))],{type:'font/woff2'}),'re-personal-font.woff2')}>WOFF2 다운로드</button></section>}
    <section className="card"><h2>저장된 실험 폰트 시험</h2><p>로컬에서 만든 초안 WOFF2와 같은 폴더의 font-metadata.json을 선택하세요. 초안에는 미검증 글자가 포함될 수 있습니다.</p>
      <label>WOFF2 파일<input type="file" accept=".woff2,font/woff2" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;try{const face=new FontFace('RELabLocalFont',await file.arrayBuffer());await face.load();if(localFace.current)document.fonts.delete(localFace.current);document.fonts.add(face);localFace.current=face;setLocalFont(file.name);setLocalMeta(null);setError('');}catch{setError('폰트 파일을 읽지 못했어요. WOFF2 파일을 확인해 주세요.');}e.target.value='';}} /></label>
      <label>같은 폰트의 정보 JSON<input type="file" accept=".json,application/json" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;try{const data=JSON.parse(await file.text());if(typeof data.characters!=='string'||!data.glyph_statuses||typeof data.glyph_statuses!=='object')throw Error();setLocalMeta(data);setError('');}catch{setLocalMeta(null);setError('폰트 정보 파일 형식이 올바르지 않아요.');}e.target.value='';}} /></label>
      {localFont && <><p>선택한 파일: {localFont}</p><p>{localMeta ? `정보 기준 지원 음절 ${Object.keys(localMeta.glyph_statuses).length}개 · 승인 ${Object.values(localMeta.glyph_statuses).filter(s=>s==='APPROVED').length}개 · 미검증 또는 검토 필요 ${Object.values(localMeta.glyph_statuses).filter(s=>s!=='APPROVED').length}개` : '지원 글자 확인을 위해 같은 폰트의 정보 JSON을 선택하세요.'}</p><p>지원하지 않는 글자: {localMeta ? [...new Set(Array.from(localPreview.normalize('NFC')).filter(c=>!/[\s]/u.test(c)&&!localMeta.characters.includes(c)))].join(' ')||'없음' : '확인 불가'}</p><p>정보 JSON과 폰트가 같은 버전인지 직접 확인해 주세요.</p><textarea aria-label="저장된 폰트 시험 문장" value={localPreview} onChange={e=>setLocalPreview(e.target.value)} /><label>크기<input type="range" min="16" max="120" value={fontSize} onChange={e=>setFontSize(Number(e.target.value))} /></label><label>자간<input type="range" min="-5" max="20" value={spacing} onChange={e=>setSpacing(Number(e.target.value))} /></label><label>줄 간격<input type="range" min="1" max="3" step="0.1" value={lineHeight} onChange={e=>setLineHeight(Number(e.target.value))} /></label><p className="labs__preview" style={{fontFamily:'RELabLocalFont, sans-serif',fontSize,letterSpacing:spacing,lineHeight,whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{localPreview}</p></>}
    </section>
    <section className="card"><h2>Eruku GPU 생성 테스트</h2><p>비공개 Kaggle 노트북에서 개발자 개인 실험으로만 실행하고 결과 PNG를 내려받아 확인하세요.</p></section><section className="card"><h2>실험 결과 및 생성 파일</h2><p>생성 결과는 직접 확인 후 위에서 가져오며 자동으로 공개되거나 저장되지 않습니다.</p></section>
    <details className="card"><summary>기존 손글씨 실험 도구</summary><p>이 화면에서 결과를 확인하고 이미지로 내려받을 수 있어요.</p><details><summary>한 줄 손글씨 재현</summary><HandwritingLineMvp onApply={file => { const a = document.createElement('a'); a.href = file.data; a.download = file.name || 'handwriting.png'; a.click(); }} /></details><details><summary>Colab 요청과 결과 가져오기</summary><HandwritingColabExperiment onApply={file => { const a = document.createElement('a'); a.href = file.data; a.download = file.name || 'handwriting.png'; a.click(); }} /></details><details><summary>글자별 추출 및 DM-Font</summary><HandwritingSamples letterText={target} onUseText={setTarget} /></details></details>
    {error && <p role="alert">{error}</p>}
  </section>;
}
