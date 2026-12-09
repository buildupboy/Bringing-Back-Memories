import { useEffect, useRef, useState } from 'react';
import { readFile } from './draft.js';
import ImageCrop from './ImageCrop.jsx';
import { makeLineRequest } from './handwritingLineExchange.js';
import { generateHandwritingLine, getHandwritingCapabilities } from '../../api/handwritingEruku.api.js';

export function HandwritingColabExperiment({ initialFile, onApply }) {
  const [original, setOriginal] = useState(initialFile || null);
  const [reference, setReference] = useState(null);
  const [cropping, setCropping] = useState(false);
  const [styleText, setStyleText] = useState('');
  const [targetText, setTargetText] = useState('');
  const [request, setRequest] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const clear = () => { setRequest(null); setResult(null); };
  const download = (data, name) => { const url = URL.createObjectURL(data); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); };
  return <section className="memory__card"><h3>AI 손글씨 재현</h3>
    <p>무료 Colab에서 직접 생성한 뒤 결과 PNG를 가져오는 실험 기능입니다. 이 화면에서 AI가 자동 실행되지는 않아요. 결과의 글자와 필체를 직접 확인해 주세요.</p>
    <h4>1. 손편지 등록</h4><label className="memory__field">사진 선택 (JPG 또는 PNG, 10MB 이하)<input type="file" accept="image/jpeg,image/png" onChange={async event => { const file = event.target.files?.[0]; event.target.value = ''; if (!file) return; if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 10 * 1024 * 1024) return setError('10MB 이하의 JPG 또는 PNG를 선택해 주세요.'); try { setOriginal(await readFile(file)); setReference(null); clear(); setError(''); } catch { setError('사진을 읽지 못했어요.'); } }} /></label>
    {original && <><img className="memory__image" src={original.data} alt="손편지 원본" /><h4>2. 손글씨 한 줄 선택</h4><p>글씨 한 줄을 드래그해 선택하세요. 원본 사진은 변경되지 않아요.</p><button type="button" onClick={() => setCropping(true)}>한 줄 선택하기</button>{cropping && <ImageCrop file={original} requireSelection selectionMessage="손글씨 한 줄을 드래그하거나 경계를 조절해 선택해 주세요." onCancel={() => setCropping(false)} onApply={file => { setReference(file); clear(); setCropping(false); }} />}</>}
    {reference && <><p>선택한 참조 이미지</p><img className="memory__image" src={reference.data} alt="선택한 손글씨 한 줄" /><label className="memory__field">선택한 줄에 적힌 문장<input maxLength={100} value={styleText} onChange={e => { setStyleText(e.target.value); clear(); }} /></label><h4>3. 새로운 문장 입력</h4><label className="memory__field">생성할 짧은 문장<input maxLength={30} value={targetText} onChange={e => { setTargetText(e.target.value); clear(); }} placeholder="예: 사랑해" /></label><h4>4. Colab에서 이미지 생성</h4><button type="button" className="memory__primary" onClick={async () => { try { const value = await makeLineRequest(reference, styleText, targetText); setRequest(value.request); setResult(null); download(new Blob([value.bytes], { type: 'application/zip' }), 're-eruku-request.zip'); setError(''); } catch (e) { setError(e.message); } }}>생성 요청 ZIP 준비</button><p>요청 ZIP을 무료 Colab 노트북에 올려 추론하고, 내려받은 PNG를 아래에 선택하세요. Colab의 무료 GPU 제공 여부는 달라질 수 있어요.</p></>}
    {request && <><label className="memory__field">Colab 결과 PNG 가져오기<input type="file" accept="image/png" onChange={async event => { const file = event.target.files?.[0]; event.target.value = ''; if (!file) return; if (file.type !== 'image/png' || file.size > 10 * 1024 * 1024 || !file.size) return setError('10MB 이하 PNG를 선택해 주세요.'); try { const image = await readFile(file); const decoded = new Image(); decoded.src = image.data; await decoded.decode(); if (!decoded.naturalWidth || !decoded.naturalHeight || decoded.naturalWidth > 12000 || decoded.naturalHeight > 4096) throw new Error(); setResult(image); setError(''); } catch { setError('올바른 PNG 이미지를 읽지 못했어요.'); } }} /></label>{result && <><h4>5. 결과 확인 및 적용</h4><p>가져온 이미지 · 요청 문장: {request.targetText}</p><p>이 이미지는 직접 가져온 파일이에요. AI 생성 여부와 글자 내용은 자동으로 검증되지 않으니 직접 확인해 주세요.</p><img className="memory__image" src={result.data} alt="가져온 손글씨 결과" /><div className="memory__row"><button type="button" onClick={() => download(new Blob([Uint8Array.from(atob(result.data.split(',')[1]), c => c.charCodeAt(0))], {type:'image/png'}), 'handwriting-result.png')}>PNG 다운로드</button><button type="button" onClick={() => setResult(null)}>다시 생성한 결과 가져오기</button><button type="button" className="memory__primary" onClick={() => onApply(result, request)}>확인 후 서간집에 이미지 추가</button></div></>}</>}
    {error && <p role="alert">{error}</p>}
  </section>;
}

export default function HandwritingLineMvp({ initialFile, onApply }) {
  const [original, setOriginal] = useState(initialFile || null);
  const [reference, setReference] = useState(null);
  const [crop, setCrop] = useState(false);
  const [target, setTarget] = useState('');
  const [style, setStyle] = useState('');
  const [manual, setManual] = useState(false);
  const [consent, setConsent] = useState(false);
  const [publicConsent, setPublicConsent] = useState(false);
  const [capabilities, setCapabilities] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const serial = useRef(0);
  useEffect(() => { let active = true; getHandwritingCapabilities().then(value => { if (!active) return; setCapabilities(value); if (!value.ocrEnabled) setManual(true); }).catch(() => { if (active) setError('손글씨 서비스 설정을 확인하지 못했어요. 로그인과 서버 연결을 확인해 주세요.'); }); return () => { active = false; }; }, []);
  const reset = () => { serial.current += 1; setResult(null); setError(''); setPublicConsent(false); };
  const run = async () => {
    if (busy) return;
    if (!original || !target.trim()) { setError('사진과 새로운 문장을 입력해 주세요.'); return; }
    if (!manual && !consent) { setError('자동 인식 이용 안내를 확인하고 동의해 주세요.'); return; }
    if (capabilities?.publicTest && !publicConsent) { setError('개인정보 없는 시험 자료인지 확인해 주세요.'); return; }
    const id = ++serial.current;
    setBusy(true); setError(''); setResult(null);
    try {
      const response = await generateHandwritingLine({ image: (reference || original).data, targetText: target, styleText: manual ? style : '', ocrConsent: consent, publicTestConsent: publicConsent });
      if (serial.current !== id) return;
      setResult({ name: 'ai-handwriting.png', type: 'image/png', data: response.image, targetText: response.targetText });
    } catch (e) {
      if (serial.current !== id) return;
      if (e.code === 'OCR_MANUAL_REQUIRED') setManual(true);
      setError(e.message || '손글씨 생성에 실패했어요.');
    } finally { setBusy(false); }
  };
  return <section className="memory__card"><h3>AI 손글씨 재현</h3>
    <p>한 줄 손글씨 사진과 새로운 문장을 입력하세요.</p>
    {capabilities?.publicTest && <p>개발자 시험: 이미지와 문장이 외부 공개 데모 서버로 전송됩니다. 개인정보가 없는 시험 자료만 사용하세요.</p>}
    {capabilities?.publicTest && !capabilities.authorized && <p role="alert">공개 시험 기능은 등록된 개발자 계정에서만 사용할 수 있어요.</p>}
    <label className="memory__field">손글씨 사진 (JPG 또는 PNG, 10MB 이하)<input disabled={busy} type="file" accept="image/jpeg,image/png" onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; if (!['image/jpeg', 'image/png'].includes(f.type) || !f.size || f.size > 10485760) { setError('10MB 이하 JPG 또는 PNG를 선택해 주세요.'); return; } try { setOriginal(await readFile(f)); setReference(null); setManual(!capabilities?.ocrEnabled); setStyle(''); setConsent(false); reset(); } catch { setError('사진을 읽지 못했어요.'); } }} /></label>
    {original && <><img className="memory__image" src={(reference || original).data} alt="손글씨 참조 이미지" /><button type="button" disabled={busy} onClick={() => setCrop(true)}>선택 사항: 한 줄 자르기</button>{crop && <ImageCrop file={original} requireSelection onCancel={() => setCrop(false)} onApply={file => { setReference(file); setCrop(false); setStyle(''); setManual(!capabilities?.ocrEnabled); setConsent(false); reset(); }} />}</>}
    <label className="memory__field">새로운 문장<input disabled={busy} maxLength={30} value={target} onChange={e => { setTarget(e.target.value); reset(); }} placeholder="예: 사랑해" /></label>
    {!manual && <label><input type="checkbox" disabled={busy} checked={consent} onChange={e => setConsent(e.target.checked)} /> 원본 사진을 CLOVA OCR에 전송해 문장을 인식하는 데 동의합니다. 운영 환경에 따라 비용이 발생할 수 있습니다.</label>}
    {capabilities?.publicTest && <label><input type="checkbox" disabled={busy} checked={publicConsent} onChange={e => setPublicConsent(e.target.checked)} /> 이미지와 문장에 개인정보가 없는 시험 자료임을 확인합니다.</label>}
    {manual && <label className="memory__field">원본 사진에 적힌 문장<input disabled={busy} maxLength={100} value={style} onChange={e => { setStyle(e.target.value); reset(); }} /></label>}
    <button type="button" className="memory__primary" disabled={busy || !capabilities || !capabilities.authorized || !original || !target.trim() || (manual && !style.trim())} onClick={run}>변환하기</button>
    {busy && <p role="status">손글씨 이미지를 생성하고 있어요. 대기 시간이 걸릴 수 있어요.</p>}
    {error && <p role="alert">{error}</p>}
    {result && <><p>AI 생성 결과 · {result.targetText}. 글자가 맞는지 확인해 주세요.</p><img className="memory__image" src={result.data} alt="AI가 생성한 손글씨" /><div className="memory__row"><a href={result.data} download="handwriting-result.png">PNG 다운로드</a><button type="button" onClick={() => onApply(result, { targetText: result.targetText, source: 'ai-generated' })}>확인 후 서간집에 적용</button></div></>}
  </section>;
}
