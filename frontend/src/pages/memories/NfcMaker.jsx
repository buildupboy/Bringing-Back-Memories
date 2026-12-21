import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useStartCheckout } from '../../features/checkout/useStartCheckout.js'; // 내 기록 · 결제 파트: 제작 정보 확인 → 결제
import { useAddToCart } from '../cart/useAddToCart.js'; // 장바구니: 결제 전 책 담기
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase.js';
import { fetchPublication, publicationKeys } from '../../api/memoryPublication.api.js';
import { prepareOrder, readFile, useLocalDraft, useLocalRecord } from './draft.js';
import { readRecord, writeRecord } from './localStore.js';
import LocalCopies from './LocalCopies.jsx';
import ServerBackup from './ServerBackup.jsx';
import PublishButton from './PublishButton.jsx';
import ClassicKeyring from './ClassicKeyring.jsx';
import AlbumPicker from './AlbumPicker.jsx';
import { MEMORY_KEYRING_CLASSIC, keyringOrderConfiguration, validQuantity } from './productSpecs.js';
import { validateClip } from './mediaClip.js';
import './Memories.css';

const initial = { type:'음성', file:null, album:null, title:'', description:'', background:'기본', clip:{enabled:false,start:0,end:''}, quantity:1 };
function Media({ draft, onDuration }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [draft.file?.data]);
  if (draft.type === '보관함 앨범') return draft.album ? <div className="memory__card"><p className="memory__eyebrow">보관함 앨범</p><h3>{draft.album.title}</h3>{draft.album.photos ? draft.album.photos.map((photo, index) => <figure key={index}><img className="memory__image" src={photo.data} alt={photo.caption || `${index + 1}번째 사진`} />{photo.caption && <figcaption>{photo.caption}</figcaption>}</figure>) : <p>공유 시 수록된 사진을 발행 시점의 사본으로 만들어요.</p>}</div> : <p>선택한 앨범이 없습니다.</p>;
  if (!draft.file) return <p>등록된 콘텐츠가 없습니다.</p>;
  const clip = draft.clip;
  const useClip = draft.type === '동영상' && clip?.enabled && Number.isFinite(Number(clip.start)) && Number.isFinite(Number(clip.end)) && Number(clip.end) > Number(clip.start);
  const handlePlay = event => { if (useClip && (event.currentTarget.currentTime < Number(clip.start) || event.currentTarget.currentTime >= Number(clip.end))) event.currentTarget.currentTime = Number(clip.start); };
  const handleTime = event => { const video = event.currentTarget; if (useClip && (video.currentTime >= Number(clip.end) || video.currentTime < Number(clip.start))) { video.pause(); video.currentTime = Number(clip.start); } };
  return <div>{draft.type === '음성' ? <audio className="memory__media" controls src={draft.file.data} onError={() => setFailed(true)} /> : <video className="memory__media" controls playsInline src={draft.file.data} onPlay={handlePlay} onTimeUpdate={handleTime} onLoadedMetadata={event => onDuration?.(event.currentTarget.duration)} onError={() => setFailed(true)} />}{failed && <p className="memory__error" role="alert">이 기기에서 파일을 재생할 수 없어요. 다른 형식의 파일을 선택해 주세요.</p>}</div>;
}
function Choices({ values, value, set }) { return <div className="memory__choices">{values.map(v => <button type="button" key={v} className="memory__choice" aria-pressed={value === v} onClick={() => set(v)}>{v}</button>)}</div>; }
function Field({ label, children }) { return <label className="memory__field">{label}{children}</label>; }
export function MemoryPlayback() {
  const { token } = useParams();
  const {value:snapshot,loading,error} = useLocalRecord('re-local-memory-' + token);
  const remote = /^[A-Za-z0-9_-]{43}$/.test(token || '');
  const [auth, setAuth] = useState({ ready: !supabase, userId: null });
  useEffect(() => {
    if (!supabase || remote) return undefined;
    let active = true; let changed = false;
    supabase.auth.getSession().then(({data}) => { if (active && !changed) setAuth({ready:true,userId:data.session?.user?.id || null}); }).catch(() => { if (active && !changed) setAuth({ready:true,userId:null}); });
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event, session) => { changed = true; if (active) setAuth({ready:true,userId:session?.user?.id || null}); });
    return () => { active = false; subscription.unsubscribe(); };
  }, [remote]);
  const published = useQuery({ queryKey: publicationKeys.read('memory', token), queryFn: () => fetchPublication('memory', token), enabled: remote, retry: false, staleTime: 0 });
  const draft = remote ? published.data : (snapshot?.ownerId && snapshot.ownerId === auth.userId ? snapshot.draft : null);
  if (!remote && !auth.ready) return <main className="memory"><div className="memory__body"><p role="status">로그인 정보를 확인하고 있어요…</p></div></main>;
  return <main className="memory"><div className="memory__body"><p className="memory__eyebrow">RE · 추억 페이지</p>{(remote ? published.isPending : loading) ? <p role="status">불러오는 중…</p> : (remote ? published.isError : error) || !draft?.file && !draft?.album ? <><h1>추억을 불러올 수 없어요</h1><p>주소가 잘못되었거나 콘텐츠를 사용할 수 없어요.</p></> : <><p>{remote ? '공유된 추억이에요.' : '이 기기에 저장된 재생용 사본입니다.'}</p><section className={`memory__card memory__page-background--${draft.background}`}><h1>{draft.title}</h1><p className="memory__pre">{draft.description}</p><Media draft={draft} /></section></>}<Link className="memory__secondary" to="/make/nfc-keyring">키링 만들기로 돌아가기</Link></div></main>;
}
export default function NfcMaker() {
  const [auth, setAuth] = useState({ ready: !supabase, userId: null });
  useEffect(() => {
    if (!supabase) return undefined;
    let active = true;
    let changed = false;
    supabase.auth.getSession().then(({ data }) => { if (active && !changed) setAuth({ ready:true, userId:data.session?.user?.id || null }); }).catch(() => { if (active && !changed) setAuth({ ready:true, userId:null }); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => { changed = true; if (active) setAuth({ ready:true, userId:session?.user?.id || null }); });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);
  if (!auth.ready) return <main className="memory"><div className="memory__body"><p role="status">로그인 정보를 확인하고 있어요…</p></div></main>;
  if (!auth.userId) return <main className="memory"><div className="memory__body"><h1>로그인이 필요해요</h1><p>키링 초안을 계정별로 보관하려면 로그인해 주세요.</p><Link className="memory__primary" to="/my/login" state={{from:'/make/nfc-keyring'}}>로그인하기</Link></div></main>;
  return <NfcEditor key={auth.userId} userId={auth.userId} />;
}
function NfcEditor({ userId }) {
  const navigate = useNavigate();
  const draftKey = `re-nfc-draft-v2:${userId}`;
  const [draft,setDraft,storageError,draftReady,,draftLoaded] = useLocalDraft(draftKey,initial);
  const checkout = useStartCheckout();
  const cart = useAddToCart();
  const importOldDraft = async () => {
    if (!window.confirm('이 기기의 이전 키링 초안을 현재 계정으로 불러올까요? 현재 초안은 바뀝니다.')) return;
    try {
      const old = await readRecord('re-nfc-draft-v1');
      if (!old?.type || !old?.clip) throw new Error('이 기기에 저장된 이전 키링 초안이 없어요.');
      await writeRecord(draftKey, old);
      setDraft(old); setScreen('type'); setHistory([]);
      setError('이전 초안을 불러왔어요. 다른 기기에서도 사용하려면 서버에 저장해 주세요.');
    } catch (err) { setError(err.message || '이전 초안을 불러오지 못했어요.'); }
  };
  const [showCopies,setShowCopies] = useState(false); const [screen,setScreen] = useState('type'); const [history,setHistory] = useState([]); const [error,setError] = useState(''); const [reading,setReading] = useState(null); const [duration,setDuration] = useState(null); const [recording,setRecording] = useState(false); const [elapsed,setElapsed] = useState(0); const [requestingMic,setRequestingMic] = useState(false); const [savingRecording,setSavingRecording] = useState(false); const [localCopy,setLocalCopy] = useState(() => { try { return localStorage.getItem('re-local-memory-latest:' + userId) || ''; } catch { return ''; } });
  const recorder = useRef(null); const stream = useRef(null); const chunks = useRef([]); const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; if (recorder.current?.state === 'recording') recorder.current.stop(); stream.current?.getTracks().forEach(t => t.stop()); }; }, []);
  useEffect(() => { if (!recording) return; const start=Date.now(); const timer=setInterval(() => setElapsed(Math.floor((Date.now()-start)/1000)),250); return () => clearInterval(timer); }, [recording]);
  const update = patch => setDraft(d => ({...d,...patch}));
  const go = next => { setError(''); setHistory(h => [...h,screen]); setScreen(next); window.scrollTo(0,0); };
  const back = () => { if (recording || requestingMic || savingRecording) { setError('녹음 또는 저장이 끝난 후 이동해 주세요.'); return; } if (!history.length) return navigate('/product/nfc-keyring'); setScreen(history[history.length-1]); setHistory(h => h.slice(0,-1)); setError(''); };
  const upload = async e => { const input = e.target; const file = input.files[0]; if (!file) return; input.value = ''; try { if (!file.type.startsWith(draft.type === '음성' ? 'audio/' : 'video/')) throw new Error('선택한 유형에 맞는 파일을 선택해 주세요.'); setReading(0); const selected = await readFile(file, setReading); setDuration(null); update({file:selected,clip:{enabled:false,start:0,end:''}}); setError(''); } catch (err) { setError(err.message || '파일을 읽지 못했어요.'); } finally { setReading(null); } };
  const record = async () => { if (recording) { setSavingRecording(true); recorder.current.stop(); setRecording(false); return; } try { if (draft.file && !window.confirm('기존 음성을 새 녹음으로 바꿀까요?')) return; if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('이 브라우저에서는 녹음을 지원하지 않습니다.'); setRequestingMic(true); stream.current = await navigator.mediaDevices.getUserMedia({audio:true}); if (!mounted.current) { stream.current.getTracks().forEach(t => t.stop()); return; } setElapsed(0); chunks.current = []; const r = new MediaRecorder(stream.current); recorder.current = r; r.ondataavailable = e => { if (e.data.size) chunks.current.push(e.data); }; r.onstop = async () => { stream.current?.getTracks().forEach(t => t.stop()); if (!mounted.current) return; try { const blob = new Blob(chunks.current,{type:r.mimeType || 'audio/webm'}); const file = new File([blob],'녹음.webm',{type:blob.type}); update({file:await readFile(file)}); } catch { setError('녹음을 저장하지 못했어요.'); } finally { if (mounted.current) setSavingRecording(false); } }; r.start(); setRecording(true); setError(''); } catch (err) { stream.current?.getTracks().forEach(t => t.stop()); setError(err.message || '마이크 권한을 확인해 주세요.'); } finally { if (mounted.current) setRequestingMic(false); } };
  const titles = {type:'추억 콘텐츠 선택',album:'앨범 선택',content:'콘텐츠 등록',page:'추억 페이지',design:'키링 제작 사양',preview:'제작 정보 확인'};
  const stage = ({type:0, album:1, content:1, page:2, design:3, preview:4})[screen];
  if (!draftReady) return <main className="memory"><div className="memory__body"><p role="status">이 기기의 초안을 불러오는 중…</p></div></main>;
  if (!draftLoaded) return <main className="memory"><div className="memory__body"><p role="alert">{storageError}</p><Link className="memory__secondary" to="/product/nfc-keyring">상품 화면으로 돌아가기</Link></div></main>;
  return <main className="memory"><header className="memory__header"><button type="button" onClick={back} aria-label="뒤로 가기">‹</button><h1>{titles[screen]}</h1><span /></header><div className="memory__body"><button type="button" className="memory__secondary" onClick={importOldDraft}>{"이 기기의 이전 초안 불러오기"}</button><ServerBackup type="nfc-keyring" draft={draft} onRestore={async value => { if (!value.type || !value.clip) throw new Error('서버 초안 형식이 올바르지 않아요.'); await writeRecord(draftKey, value); setDraft(value); setScreen('type'); }} /><p className="memory__muted">편집 내용은 이 기기에 저장돼요. 다른 기기에서 이어 하려면 서버에 직접 저장해 주세요.</p><div className="memory__stepper" aria-label={`제작 ${stage + 1}단계 / 5단계`}>{Array.from({length:5}, (_,i) => <span key={i} className={i <= stage ? 'is-done' : ''} />)}</div><p className="memory__step-label">{['콘텐츠 선택','콘텐츠 등록','추억 페이지','키링 꾸미기','완성 확인'][stage]}</p>{storageError && <p role="alert" className="memory__error">{storageError}</p>}{error && <p role="alert" className="memory__error">{error}</p>}
  {screen === 'type' && <><h2>어떤 추억을 남길까요?</h2><button className="memory__secondary" onClick={() => setShowCopies(true)}>저장한 사본 관리</button>{showCopies && <LocalCopies kind="memory" ownerId={userId} onClose={() => setShowCopies(false)} onDeleted={id => { if (id === localCopy) setLocalCopy(''); }} />}<button className="memory__secondary" onClick={() => { if (window.confirm('이 기기의 현재 키링 초안을 지울까요? 저장한 사본은 유지돼요.')) setDraft(initial); }}>현재 초안 지우기</button><Choices values={['음성','동영상','보관함 앨범']} value={draft.type} set={type => { if (type !== draft.type && (draft.file || draft.album) && !window.confirm('유형을 바꾸면 현재 선택한 콘텐츠가 해제됩니다. 계속할까요?')) return; update({type,file:type === draft.type ? draft.file : null,album:type === draft.type ? draft.album : null}); }} /><button className="memory__primary" onClick={() => go(draft.type === '보관함 앨범' ? 'album' : 'content')}>다음</button></>}
  {screen === 'album' && <AlbumPicker selected={draft.album} onSelect={album => { update({album,title:draft.title || album.title}); go('content'); }} onCancel={back} />}
  {screen === 'content' && <><h2>{draft.type === '보관함 앨범' ? '선택한 앨범을 확인해 주세요' : `${draft.type}을 등록해 주세요`}</h2>{draft.type === '보관함 앨범' ? <><Media draft={draft} /><button className="memory__secondary" onClick={() => go('album')}>앨범 다시 선택하기</button></> : <><Field label={`${draft.type} 파일 선택`}><input type="file" accept={draft.type === '음성' ? 'audio/*' : 'video/*'} onChange={upload} disabled={reading !== null || recording || requestingMic || savingRecording} /></Field>{reading !== null && <p role="status">파일을 읽는 중이에요 · {reading}%</p>}{draft.type === '음성' && <button className="memory__secondary" disabled={savingRecording || requestingMic} onClick={record}>{requestingMic ? '마이크 연결 중…' : savingRecording ? '녹음 저장 중…' : recording ? '녹음 종료' : draft.file ? '다시 녹음하기' : '직접 녹음하기'}</button>}{recording && <p className="memory__recording" role="status"><span aria-hidden="true">●</span> 녹음 중 · {String(Math.floor(elapsed/60)).padStart(2,'0')}:{String(elapsed%60).padStart(2,'0')}</p>}{draft.file && <div className="memory__card"><p>{draft.file.name}</p><Media draft={draft} onDuration={setDuration} /><button disabled={recording || requestingMic || savingRecording} onClick={() => { setDuration(null); update({file:null,clip:{enabled:false,start:0,end:''}}); }}>파일 삭제</button></div>}{draft.type === '동영상' && draft.file && <section className="memory__card"><label className="memory__clip-toggle"><input type="checkbox" checked={Boolean(draft.clip?.enabled)} onChange={e => update({clip:{...draft.clip,enabled:e.target.checked,start:draft.clip?.start ?? 0,end:draft.clip?.end || (Number.isFinite(duration) ? duration : '')}})} /> 일부 구간만 재생하기</label>{draft.clip?.enabled && <><p>영상 원본은 그대로 두고, 선택한 구간만 미리 재생해요. {Number.isFinite(duration) ? `전체 길이 ${duration.toFixed(1)}초` : '영상 길이 확인 중'}</p><Field label="시작 위치"><input type="range" min="0" max={Number.isFinite(duration) ? duration : 0} step="0.1" value={draft.clip.start || 0} onChange={e => update({clip:{...draft.clip,start:e.target.value}})} disabled={!Number.isFinite(duration)} /></Field><Field label="끝 위치"><input type="range" min="0" max={Number.isFinite(duration) ? duration : 0} step="0.1" value={draft.clip.end || 0} onChange={e => update({clip:{...draft.clip,end:e.target.value}})} disabled={!Number.isFinite(duration)} /></Field><Field label="시작 시간 (초)"><input type="number" min="0" step="0.1" value={draft.clip.start} onChange={e => update({clip:{...draft.clip,start:e.target.value}})} /></Field><Field label="끝 시간 (초)"><input type="number" min="0" step="0.1" value={draft.clip.end} onChange={e => update({clip:{...draft.clip,end:e.target.value}})} /></Field></>}</section>}</>}<Field label="제목 *"><input value={draft.title} onChange={e => update({title:e.target.value})} /></Field><Field label="설명"><textarea value={draft.description} onChange={e => update({description:e.target.value})} /></Field><button className="memory__primary" disabled={recording || requestingMic || savingRecording || reading !== null} onClick={() => { if (draft.type === '보관함 앨범' ? !draft.album : !draft.file) return setError(draft.type === '보관함 앨범' ? '보관함에서 앨범을 선택해 주세요.' : '음성 또는 동영상 파일을 등록해 주세요.'); if (!draft.title.trim()) return setError('제목을 입력해 주세요.'); if (draft.type === '동영상') { const clipError = validateClip(draft.clip,duration); if (clipError) return setError(clipError); } go('page'); }}>추억 페이지 만들기</button></>}
  {screen === 'page' && <><h2>추억 페이지 미리보기</h2><Choices values={['기본','차분한']} value={draft.background} set={background => update({background})} /><div className={`memory__card memory__page-background--${draft.background}`}><p className="memory__eyebrow">RE · 추억 페이지</p><h3>{draft.title}</h3><p className="memory__pre">{draft.description}</p><Media draft={draft} /></div><section className="memory__card"><h3>공개 범위</h3><p>발행한 공유 주소를 아는 사람은 누구나 볼 수 있어요. 비밀번호와 다운로드 설정은 아직 지원하지 않아요.</p><label className="memory__disabled-option"><input type="checkbox" disabled /> 비밀번호로 보호하기</label><label className="memory__disabled-option"><input type="checkbox" disabled /> 다운로드 허용하기</label></section><p>이 화면은 미리보기예요. 공유 주소는 제작 정보 확인 화면에서 발행할 수 있어요.</p><button className="memory__primary" onClick={() => go('design')}>키링 제작 사양 보기</button></>}
  {screen === 'design' && <><p className="memory__eyebrow">RE MEMORY KEYRING — CLASSIC</p><h2>추억을 담는 작은 키링</h2><p>짙은 갈색 바탕에 편지 봉투와 RE 심볼을 담은 한 가지 디자인이에요.</p><div className="product-detail__hero"><ClassicKeyring /></div><section className="memory__card"><h3>키링 제작 사양</h3><dl className="memory__spec-list"><div><dt>기준 업체</dt><dd>{MEMORY_KEYRING_CLASSIC.vendor}</dd></div><div><dt>크기</dt><dd>약 50 × 56mm</dd></div><div><dt>소재</dt><dd>투명 아크릴 · 두께 3mm</dd></div><div><dt>고리</dt><dd>기본 메탈 고리</dd></div><div><dt>디자인</dt><dd>딥브라운 · 봉투 심볼</dd></div></dl><p>크기와 칼선, 고리 위치는 실제 제작 전 마플 에디터에서 확인해야 해요.</p></section><Field label="수량 (1개부터)"><input type="number" min="1" step="1" value={draft.quantity} onChange={e => update({quantity:e.target.value})} /></Field><button className="memory__primary" onClick={() => { const quantity=Number(draft.quantity); if (!validQuantity(quantity, MEMORY_KEYRING_CLASSIC.minimumQuantity)) return setError('키링은 1개 이상 선택해 주세요.'); update({quantity}); go('preview'); }}>다음</button></>}
  {screen === 'preview' && <><PublishButton kind="memory" snapshot={draft} /><h2>제작 정보를 확인해 주세요</h2><div className="memory__preview-pair"><div className="product-detail__hero memory__keyring-preview"><ClassicKeyring /></div><div className={`memory__card memory__page-background--${draft.background}`}><p className="memory__eyebrow">추억 페이지 미리보기</p><h3>{draft.title}</h3><p className="memory__pre">{draft.description}</p><Media draft={draft} /><p>클래식 · 투명 아크릴 3mm · {draft.quantity}개</p><p>배경: {draft.background}</p><p>가격 및 제작 기간: 확인 중</p></div></div><p>실제 제작 전 크기·칼선·고리 위치를 확인해 주세요. 안내 카드는 별도 제작 예정이에요.</p><p>공유 주소를 발행한 뒤 지원 기기에서는 NFC 태그 기록을 시도할 수 있어요. 기록 후 태그를 다시 읽어 주소가 열리는지 확인해 주세요. 마플은 제작 시작 후 태그 URL을 변경할 수 없다고 안내해요.</p><button className="memory__secondary" onClick={async () => { try { const id=crypto.randomUUID(); await writeRecord('re-local-memory-'+id,{draft,ownerId:userId,createdAt:new Date().toISOString()}); try { localStorage.setItem('re-local-memory-latest:' + userId,id); } catch { /* 목록에서 다시 열 수 있음 */ } setLocalCopy(id); setError(''); } catch { setError('브라우저에 재생용 사본을 저장하지 못했어요.'); } }}>이 기기에 재생용 사본 만들기</button>{localCopy && <Link className="memory__secondary" to={`/memory/${localCopy}`}>최근 재생용 사본 열기</Link>}<button className="memory__secondary" onClick={() => setShowCopies(true)}>저장한 사본 관리</button>{showCopies && <LocalCopies kind="memory" ownerId={userId} onClose={() => setShowCopies(false)} onDeleted={id => { if (id === localCopy) setLocalCopy(''); }} />}<button className="memory__secondary" onClick={() => go('content')}>콘텐츠 수정하기</button><button className="memory__secondary" onClick={() => go('design')}>키링 수량 수정하기</button><button className="memory__secondary" disabled={cart.pending} onClick={() => cart.add({ productType:'keyring', title:draft.title || '우리 가족 키링', deliveryType:'print', quantity:Number(draft.quantity) || 1 })}>{cart.pending ? '담는 중…' : '장바구니 담기'}</button>{cart.error && <p role="alert">{cart.error}</p>}<button className="memory__primary" disabled={checkout.pending} onClick={() => { try { sessionStorage.setItem('re-order-handoff',JSON.stringify(prepareOrder('nfc-keyring',keyringOrderConfiguration(draft)))); } catch { /* 결제는 서버 주문서로 진행 — 세션 사본은 없어도 된다 */ } checkout.start({ productType:'keyring', title:draft.title || '우리 가족 키링', deliveryType:'print', quantity:Number(draft.quantity) || 1 }); }}>{checkout.pending ? '결제 화면을 여는 중…' : '결제하기'}</button>{checkout.error && <p role="alert">{checkout.error}</p>}</>}
  </div></main>;
}





