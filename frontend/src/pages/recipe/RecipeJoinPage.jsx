// 가족 초대 주소로 들어오는 화면 — 로그인 없이 이름만 쓰고 영상 · 녹음 · 손글씨 메모 사진을 올린다. (사진첩 AlbumJoinPage 와 같은 방식)
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { fetchCollectInvite, uploadCollectItem } from '../../api/recipeCollect.api.js';
import '../album/AlbumFlow.css';

const KINDS = [
  { kind: 'video', label: '요리 영상', hint: '만드는 모습을 찍은 영상', accept: 'video/mp4,video/webm,video/quicktime,video/ogg' },
  { kind: 'voice', label: '말로 설명한 녹음', hint: '레시피를 말로 들려주는 녹음', accept: 'audio/*' },
  { kind: 'photo', label: '책에 넣을 사진', hint: '완성된 음식, 가족 사진 등 책에 실을 사진', accept: 'image/jpeg,image/png,image/webp,image/gif,image/avif' },
  { kind: 'memo', label: '손글씨 메모 사진', hint: '적어 둔 레시피를 찍은 사진', accept: 'image/jpeg,image/png,image/webp,image/gif,image/avif' },
];
const storeKey = (token) => `re.recipe.guest.${token.slice(0, 16)}`;

function loadGuest(token) {
  try { return JSON.parse(window.localStorage.getItem(storeKey(token)) || 'null'); } catch { return null; }
}
function saveGuest(token, guest) {
  try { window.localStorage.setItem(storeKey(token), JSON.stringify(guest)); } catch { /* 저장할 수 없으면 이번 방문에서만 기억한다. */ }
}

// 녹음 파일의 길이(초). 읽지 못하면 비워 둔다.
function audioSeconds(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    const done = (value) => { URL.revokeObjectURL(url); resolve(value); };
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => done(Number.isFinite(audio.duration) ? Math.round(audio.duration) : undefined);
    audio.onerror = () => done(undefined);
    audio.src = url;
  });
}

export default function RecipeJoinPage() {
  const { token = '' } = useParams();
  const inputs = useRef({});
  const [info, setInfo] = useState(null);
  const [problem, setProblem] = useState('');
  const [guest, setGuest] = useState(() => loadGuest(token)); // { guestId, name }
  const [name, setName] = useState('');
  const [uploaded, setUploaded] = useState(0);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetchCollectInvite(token, guest?.guestId)
      .then((result) => {
        if (cancelled) return;
        setInfo(result);
        setUploaded(result.myCount ?? 0);
        if (result.myName && !guest) setGuest({ guestId: loadGuest(token)?.guestId, name: result.myName });
      })
      .catch((reason) => { if (!cancelled) setProblem(reason.message || '초대 주소를 확인하지 못했어요.'); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const limit = info?.maxPerPerson || 50;
  const remaining = Math.max(0, limit - uploaded);
  const cleanName = (guest?.name || name).trim();

  async function onPick(kind, event) {
    const files = [...event.target.files];
    event.target.value = '';
    if (!files.length) return;
    if (!cleanName) { setError('이름을 먼저 입력해 주세요.'); return; }
    setBusy(true); setError(''); setMessage('');
    let current = guest;
    let done = 0;
    let failedMessage = '';
    const queue = files.slice(0, remaining || files.length);
    setProgress({ done: 0, total: queue.length });
    for (const file of queue) {
      try {
        const duration = kind === 'voice' ? await audioSeconds(file) : undefined;
        const result = await uploadCollectItem(token, file, { kind, guestName: cleanName, guestId: current?.guestId, duration });
        current = { guestId: result.guestId, name: result.name };
        saveGuest(token, current);
        setGuest(current);
        setUploaded(result.count);
        done += 1;
        setProgress({ done, total: queue.length });
      } catch (reason) {
        failedMessage = reason.message || '자료를 올리지 못했어요.';
        if (['UPLOAD_LIMIT'].includes(reason.code) || [403, 404, 410].includes(reason.status)) break; // 더 올려도 소용없는 오류는 멈춘다.
      }
    }
    setBusy(false); setProgress(null);
    if (files.length > queue.length) failedMessage = failedMessage || `올릴 수 있는 만큼만 올렸어요. 남은 ${files.length - queue.length}개는 올리지 않았어요.`;
    if (done) setMessage(`자료 ${done}개를 올렸어요. 고마워요!`);
    if (failedMessage) setError(failedMessage);
  }

  return (
    <section className="album-flow">
      <header className="album-flow__header" style={{ gridTemplateColumns: '1fr' }}>
        <span className="album-flow__brand">RE · 레시피북</span>
      </header>
      <div className="album-flow__body">
        {problem ? (
          <div className="album-flow__heading"><h1>초대 주소를 사용할 수 없어요</h1><p>{problem}</p></div>
        ) : !info ? (
          <div role="status" className="album-flow__loading">초대 내용을 확인하고 있어요.</div>
        ) : (
          <>
            <div className="album-flow__heading">
              <h1>{info.title}</h1>
              <p>가족 레시피를 함께 모으고 있어요. 이름을 쓰고 아는 방법으로 자료를 올려 주세요. 로그인은 필요 없어요.</p>
            </div>
            {!guest ? (
              <label className="album-stage__field">내 이름
                <input maxLength="20" value={name} onChange={(event) => setName(event.target.value)} placeholder="예: 큰이모" />
              </label>
            ) : (
              <div className="album-stage__summary"><span>{guest.name}님이 올린 자료</span><strong>{uploaded}/{limit}개</strong></div>
            )}
            {KINDS.map((item) => (
              <div key={item.kind}>
                <input ref={(node) => { inputs.current[item.kind] = node; }} type="file" accept={item.accept} multiple={item.kind !== 'voice'} hidden onChange={(event) => onPick(item.kind, event)} />
                <button type="button" className="album-flow__primary" disabled={busy || remaining === 0 || !cleanName} onClick={() => inputs.current[item.kind]?.click()}>
                  {busy ? `올리는 중… ${progress?.done ?? 0}/${progress?.total ?? 0}` : remaining === 0 ? '더 올릴 수 없어요' : `${item.label} 올리기`}
                </button>
                <p className="album-flow__note" style={{ marginTop: 4 }}>{item.hint}</p>
              </div>
            ))}
            <p className="album-flow__note">자료는 한 사람당 {limit}개까지 올릴 수 있고, 주소는 {new Date(info.expiresAt).getMonth() + 1}월 {new Date(info.expiresAt).getDate()}일까지 사용할 수 있어요.</p>
            {message && <p className="album-flow__notice" role="status">{message}</p>}
            {error && <p className="album-stage__error" role="alert">{error}</p>}
          </>
        )}
      </div>
    </section>
  );
}
