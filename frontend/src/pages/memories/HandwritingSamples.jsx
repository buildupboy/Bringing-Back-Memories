import { useEffect, useState } from 'react';
import { readFile } from './draft.js';
import { deleteRecord, listRecords, writeRecord } from './localStore.js';
import { useMutation } from '@tanstack/react-query';
import { fetchMemoryBackup, saveMemoryBackup } from '../../api/memoryBackup.api.js';
import HandwritingGlyphEditor from './HandwritingGlyphEditor.jsx';
import HandwritingAI from './HandwritingAI.jsx';
import HandwritingExchange from './HandwritingExchange.jsx';
import HandwrittenText from './HandwrittenText.jsx';
import { handwritingCoverageForText } from './handwritingText.js';

const sentences = [
  '사랑하는 가족에게 따뜻한 마음을 전합니다.',
  '오늘도 웃음 가득한 하루를 보내세요.',
  '봄바람이 불면 함께 걷던 길이 생각나요.',
  '고맙고 소중한 추억을 오래 간직할게요.',
  '우리 다시 만나는 날까지 건강하게 지내요.',
  '파란 하늘 아래 예쁜 꽃이 활짝 피었어요.',
  '작은 별빛처럼 늘 곁에서 빛나 주세요.',
  '기쁜 날과 슬픈 날을 함께해 주어 고마워요.',
  '맛있는 밥을 먹고 푹 쉬는 것도 잊지 마세요.',
  '당신의 모든 순간을 진심으로 응원합니다.',
  '새벽 창문 너머로 조용한 빗소리가 들려요.',
  '지난겨울 눈 내리던 풍경이 아직 선명해요.',
  '차 한 잔을 마시며 옛 사진을 꺼내 봅니다.',
  '서툰 말보다 다정한 손길이 큰 힘이 됐어요.',
  '좋아하는 노래를 들으면 그날이 떠올라요.',
  '언제나 씩씩하게 꿈을 향해 나아가길 바라요.',
  '멀리 있어도 우리 마음은 늘 이어져 있어요.',
  '평범한 하루가 모여 특별한 이야기가 됩니다.',
  '햇살이 비치는 창가에서 편지를 씁니다.',
  '함께한 시간은 무엇과도 바꿀 수 없는 선물이에요.',
];

export default function HandwritingSamples({ initialFile = null, onApply, letterText = '', onUseText }) {
  const [mode, setMode] = useState('간편');
  const [open, setOpen] = useState(Boolean(initialFile));
  const [name, setName] = useState('');
  const [files, setFiles] = useState(() => initialFile ? [initialFile] : []);
  const [saved, setSaved] = useState([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [activeKey, setActiveKey] = useState(null);
  const backup = useMutation({ mutationFn: draft => saveMemoryBackup('handwriting-samples', draft, setMessage) });
  const restore = useMutation({ mutationFn: () => fetchMemoryBackup('handwriting-samples') });
  const refresh = async () => setSaved(await listRecords('re-handwriting-sample-'));
  useEffect(() => { refresh().catch(() => setMessage('저장된 샘플을 불러오지 못했어요.')); }, []);
  const upload = async event => {
    const input = event.target;
    const selectedFiles = Array.from(input.files);
    input.value = '';
    if (selectedFiles.some(file => !['image/jpeg', 'image/png'].includes(file.type) || file.size > 10 * 1024 * 1024)) return setMessage('JPG 또는 PNG 이미지를 한 장당 10MB 이하로 선택해 주세요.');
    setBusy(true);
    try { const images = await Promise.all(selectedFiles.map(file => readFile(file))); setFiles(current => [...current, ...images]); setMessage(''); }
    catch { setMessage('사진을 읽지 못했어요. 다시 선택해 주세요.'); }
    finally { setBusy(false); }
  };
  const save = async () => {
    if (!name.trim() || !files.length) return setMessage('샘플 이름과 사진을 입력해 주세요.');
    setBusy(true);
    try { const key = 're-handwriting-sample-' + crypto.randomUUID(); await writeRecord(key, { name: name.trim(), mode, files, createdAt: new Date().toISOString() }); setName(''); setFiles(initialFile ? [initialFile] : []); await refresh(); setActiveKey(key); setMessage('샘플을 저장했어요. 아래에서 글자를 선택해 주세요.'); }
    catch { setMessage('샘플을 저장하지 못했어요. 저장 공간을 확인해 주세요.'); }
    finally { setBusy(false); }
  };
  const selected = mode === '간편' ? sentences.slice(0, 5) : sentences;
  const active = saved.find(item => item.key === activeKey)?.value;
  return <section className="memory__card">
    <h3>내 손글씨로 꾸미기</h3>
    <p>사진에서 글자를 모아 편지 미리보기에 적용해요. 등록하지 않은 글자는 기본 글씨로 표시돼요. 글꼴 파일을 생성하는 기능은 아직 지원하지 않아요. 다른 사람의 글씨는 사용 권한과 동의를 확인해 주세요.</p>
    <button type="button" className="memory__secondary" onClick={() => setOpen(!open)}>{open ? '샘플 안내 닫기' : '샘플 작성 안내 보기'}</button>
    {open && <div>
      <p>{initialFile ? '현재 편지 사진으로 손글씨 샘플을 준비해요.' : '편지나 손글씨 사진을 선택해 주세요.'}</p><details><summary>새로 작성할 문장이 필요하다면</summary><p>밝은 곳에서 그림자 없이 촬영해 주세요. 문장 수는 실험용이에요.</p>
      <div className="memory__choices">{['간편', '정밀'].map(value => <button type="button" key={value} className="memory__choice" aria-pressed={mode === value} onClick={() => setMode(value)}>{value} · {value === '간편' ? 5 : 20}문장</button>)}</div>
      <p>문장 수는 테스트용 가안이에요. 글꼴 품질과 필요한 샘플 양은 아직 검증되지 않았어요. 기존 편지만 있는 경우에는 글자 확보 방법을 별도로 개발해야 해요.</p>
      <ol>{selected.map(sentence => <li key={sentence}>{sentence}</li>)}</ol></details>
      <label className="memory__field">샘플 이름<input value={name} maxLength={80} onChange={event => setName(event.target.value)} placeholder="예: 할머니 손글씨" /></label>
      {!initialFile && <><label className="memory__field">손글씨 사진 선택 (JPG 또는 PNG, 장당 10MB 이하)<input type="file" accept="image/jpeg,image/png" multiple onChange={upload} disabled={busy} /></label>
      {files.map((file, index) => <div className="memory__row" key={index}><img className="memory__thumb" src={file.data} alt={`등록할 손글씨 사진 ${index + 1}`} /><span>{file.name}</span><button type="button" onClick={() => setFiles(current => current.filter((_, i) => i !== index))}>삭제</button></div>)}</>}
      <button type="button" className="memory__primary" disabled={busy} onClick={save}>샘플 저장</button>
      <p>사진은 이 기기의 브라우저에만 저장돼요. 브라우저 데이터를 지우거나 다른 기기를 사용하면 볼 수 없어요.</p>
      <h4>저장한 샘플</h4>
      {active && <div><p>{active.name} · 이 편지에 필요한 저장된 한글 {handwritingCoverageForText(letterText, active.glyphs).present.length}종 · 부족한 한글 {handwritingCoverageForText(letterText, active.glyphs).missing.length}종</p><div className="memory__pre"><HandwrittenText text={letterText} glyphs={active.glyphs} highlightMissing /></div><HandwritingExchange key={activeKey} recordKey={activeKey} sample={active} onChange={refresh} letterText={letterText} /></div>}
      <details><summary>계정에 보관하거나 불러오기</summary><p>계정에 저장하면 다른 기기에서 불러올 수 있어요. 저장할 때 계정에 있던 샘플 모음은 현재 이 기기의 모음으로 교체돼요.</p>
      <div className="memory__row"><button type="button" className="memory__secondary" disabled={busy || backup.isPending || restore.isPending} onClick={async () => { if (!window.confirm('계정에 저장된 손글씨 샘플 모음을 이 기기의 샘플로 교체할까요?')) return; try { const items = await listRecords('re-handwriting-sample-'); await backup.mutateAsync({ samples: items }); setMessage('손글씨 샘플을 계정에 저장했어요.'); } catch (error) { setMessage(error.message || '계정에 저장하지 못했어요.'); } }}>계정에 샘플 저장</button><button type="button" className="memory__secondary" disabled={busy || backup.isPending || restore.isPending} onClick={async () => { try { const result = await restore.mutateAsync(); const samples = result?.draft?.samples; if (result?.version !== 1 || result.type !== 'handwriting-samples' || !Array.isArray(samples) || samples.some(item => typeof item?.key !== 'string' || !/^re-handwriting-sample-[0-9a-f-]{36}$/i.test(item.key) || !item.value || !Array.isArray(item.value.files))) throw new Error('저장된 샘플 형식이 올바르지 않아요.'); for (const item of samples) await writeRecord(item.key, item.value); await refresh(); setMessage('계정에서 샘플을 불러왔어요. 같은 샘플은 계정에 저장된 내용으로 바뀌었어요.'); } catch (error) { setMessage(error.message || '계정에서 불러오지 못했어요.'); } }}>계정에서 불러오기</button></div>
      </details>{!saved.length && <p>저장된 샘플이 없어요.</p>}
      {saved.map(({ key, value }) => <details key={key} open={activeKey === key} onToggle={event => { if (event.currentTarget.open) setActiveKey(key); else if (activeKey === key) setActiveKey(null); }}><summary>{value.name} · 사진 {value.files.length}장</summary><HandwritingGlyphEditor recordKey={key} sample={value} onChange={refresh} /><HandwritingAI recordKey={key} sample={value} onChange={refresh} letterText={letterText} onUseText={onUseText} />{onApply && <button type="button" className="memory__primary" disabled={!value.glyphs?.length} onClick={() => { onApply({ name: value.name, glyphs: value.glyphs.map(({ label, data, source }) => ({ label, data, ...(source ? { source } : {}) })) }); setMessage('모은 글자를 이 편지에 적용했어요.'); }}>모은 손글씨를 이 편지에 적용</button>}<button type="button" disabled={busy} onClick={async () => { if (!window.confirm(`‘${value.name}’ 샘플을 삭제할까요?`)) return; setBusy(true); try { await deleteRecord(key); await refresh(); setMessage('샘플을 삭제했어요.'); } catch { setMessage('샘플을 삭제하지 못했어요.'); } finally { setBusy(false); } }}>샘플 삭제</button></details>)}
      {message && <p role="status">{message}</p>}
    </div>}
  </section>;
}
