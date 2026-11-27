import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { fetchInviteInfo, uploadGuestPhoto } from '../../api/photo.api.js';
import './AlbumFlow.css';

// 가족 초대 주소로 들어오는 화면. 로그인 없이 이름만 쓰고 사진을 올린다.
const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,image/avif';
const storeKey = (token) => `re.album.guest.${token.slice(0, 16)}`;

function loadGuest(token) {
  try { return JSON.parse(window.localStorage.getItem(storeKey(token)) || 'null'); } catch { return null; }
}
function saveGuest(token, guest) {
  try { window.localStorage.setItem(storeKey(token), JSON.stringify(guest)); } catch { /* 저장할 수 없으면 이번 방문에서만 기억한다. */ }
}

async function sizeOf(file) {
  try {
    const bitmap = await createImageBitmap(file);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size;
  } catch { return {}; }
}

export default function AlbumJoinPage() {
  const { token = '' } = useParams();
  const inputRef = useRef(null);
  const [info, setInfo] = useState(null); // { albumTitle, expiresAt, maxPerPerson }
  const [problem, setProblem] = useState(''); // 주소가 올바르지 않을 때 보여줄 안내
  const [guest, setGuest] = useState(() => loadGuest(token)); // { memberId, name }
  const [name, setName] = useState('');
  const [uploaded, setUploaded] = useState(() => loadGuest(token)?.count || 0); // 내가 올린 장수 (서버가 알려준 값을 이 기기에도 적어 둔다)
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(null); // { done, total }
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetchInviteInfo(token)
      .then((result) => { if (!cancelled) setInfo(result); })
      .catch((reason) => { if (!cancelled) setProblem(reason.message || '초대 주소를 확인하지 못했어요.'); });
    return () => { cancelled = true; };
  }, [token]);

  const limit = info?.maxPerPerson || 50;
  const remaining = Math.max(0, limit - uploaded);

  async function onPick(event) {
    const files = [...event.target.files];
    event.target.value = '';
    if (!files.length) return;
    const cleanName = (guest?.name || name).trim();
    if (!cleanName) { setError('이름을 먼저 입력해 주세요.'); return; }
    setBusy(true); setError(''); setMessage('');
    let current = guest;
    let done = 0;
    let failedMessage = '';
    const queue = files.slice(0, remaining || files.length);
    setProgress({ done: 0, total: queue.length });
    for (const file of queue) {
      try {
        const result = await uploadGuestPhoto(token, file, { guestName: cleanName, memberId: current?.memberId, ...(await sizeOf(file)) });
        current = { memberId: result.memberId, name: result.name, count: result.count };
        saveGuest(token, current);
        setGuest(current);
        done += 1;
        setUploaded(result.count);
        setProgress({ done, total: queue.length });
      } catch (reason) {
        failedMessage = reason.message || '사진을 올리지 못했어요.';
        if (reason.code === 'UPLOAD_LIMIT' || reason.status === 410 || reason.status === 404 || reason.status === 403) break; // 더 올려도 소용없는 오류는 멈춘다.
      }
    }
    setBusy(false); setProgress(null);
    if (files.length > queue.length) failedMessage = failedMessage || `한 번에 올릴 수 있는 만큼만 올렸어요. 남은 ${files.length - queue.length}장은 올리지 않았어요.`;
    if (done) setMessage(`사진 ${done}장을 올렸어요. 고마워요!`);
    if (failedMessage) setError(failedMessage);
  }

  return (
    <section className="album-flow">
      <header className="album-flow__header" style={{ gridTemplateColumns: '1fr' }}>
        <span className="album-flow__brand">RE · 사진첩</span>
      </header>
      <div className="album-flow__body">
        {problem ? (
          <div className="album-flow__heading"><h1>초대 주소를 사용할 수 없어요</h1><p>{problem}</p></div>
        ) : !info ? (
          <div role="status" className="album-flow__loading">초대 내용을 확인하고 있어요.</div>
        ) : (
          <>
            <div className="album-flow__heading">
              <h1>{info.albumTitle}</h1>
              <p>가족이 함께 만드는 사진첩이에요. 이름을 쓰고 사진을 올려 주세요. 로그인은 필요 없어요.</p>
            </div>
            {!guest ? (
              <label className="album-stage__field">내 이름
                <input maxLength="20" value={name} onChange={(event) => setName(event.target.value)} placeholder="예: 큰이모" />
              </label>
            ) : (
              <div className="album-stage__summary"><span>{guest.name}님이 올린 사진</span><strong>{uploaded}/{limit}장</strong></div>
            )}
            <input ref={inputRef} type="file" accept={ACCEPT} multiple hidden onChange={onPick} />
            <button type="button" className="album-flow__primary" disabled={busy || remaining === 0 || (!guest && !name.trim())} onClick={() => inputRef.current?.click()}>
              {busy ? `올리는 중… ${progress?.done ?? 0}/${progress?.total ?? 0}` : remaining === 0 ? '더 올릴 수 없어요' : '사진 고르기'}
            </button>
            <p className="album-flow__note">사진은 한 사람당 {limit}장까지 올릴 수 있고, 주소는 {new Date(info.expiresAt).getMonth() + 1}월 {new Date(info.expiresAt).getDate()}일까지 사용할 수 있어요.</p>
            {message && <p className="album-flow__notice" role="status">{message}</p>}
            {error && <p className="album-stage__error" role="alert">{error}</p>}
          </>
        )}
      </div>
    </section>
  );
}
