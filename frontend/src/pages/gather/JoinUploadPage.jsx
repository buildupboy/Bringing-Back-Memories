// G-03 가족 업로드 (모바일 웹) — 부모님 · 친척 세대가 앱 설치 없이 쓰는 화면이라 가장 단순해야 한다.
//   - 로그인 없음. 이름 한 칸만 받는다.
//   - 버튼은 「사진 고르기」 하나 (여러 장 선택)
//   - 이어 올리기: 한 장씩 올리고, 끊기면 다시 시도한다. 창을 닫았다 다시 골라도 이미 올린 사진은 건너뛴다.
//   - 하단 탭 없이 단독 화면이다 (routes.jsx 에서 AppLayout 밖).
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { deleteFamilyPhoto, fetchJoinInfo, gatherKeys, uploadFamilyPhoto } from '../../api/gather.api.js';
import Icon from '../../components/common/Icon.jsx';
import PhotoTile from '../../components/common/PhotoTile.jsx';
import ProgressBar from '../../components/common/ProgressBar.jsx';
import '../../components/common/ui.css';
import { getGuestKey, loadSavedName, readImageMeta, saveName } from './imageMeta.js';
import './JoinUploadPage.css';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const RETRY_DELAYS = [1000, 3000, 6000];

export default function JoinUploadPage() {
  const { token } = useParams();
  const guestKey = useRef(getGuestKey()).current;
  const queryClient = useQueryClient();
  const info = useQuery({
    queryKey: gatherKeys.join(token),
    queryFn: () => fetchJoinInfo(token, guestKey),
    retry: false,
  });

  const [name, setName] = useState(loadSavedName);
  const [nameError, setNameError] = useState(null);
  const [job, setJob] = useState(null); // { total, done, failed, duplicates, lowRes, running, offline }
  const inputRef = useRef(null);
  const queueRef = useRef([]);
  const runningRef = useRef(false); // 업로드 루프가 두 번 돌지 않게

  useEffect(() => {
    if (!name && info.data?.myName) setName(info.data.myName);
  }, [info.data?.myName, name]);

  // 네트워크가 돌아오면 남은 사진을 이어서 올린다
  useEffect(() => {
    const resume = () => {
      if (queueRef.current.length > 0 && !runningRef.current) runQueue();
    };
    window.addEventListener('online', resume);
    return () => window.removeEventListener('online', resume);
  });

  async function uploadOne(file, uploaderName) {
    const meta = await readImageMeta(file);
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await uploadFamilyPhoto(token, { ...meta, guestKey, uploaderName });
      } catch (e) {
        const retryable = e.code === 'NETWORK_ERROR' || e.status >= 500;
        if (!retryable || attempt >= RETRY_DELAYS.length) throw e;
        await wait(RETRY_DELAYS[attempt]);
      }
    }
  }

  async function runQueue() {
    runningRef.current = true;
    try {
      await drainQueue();
    } finally {
      runningRef.current = false;
    }
  }

  async function drainQueue() {
    const uploaderName = name.trim();
    setJob((j) => ({ ...j, running: true, offline: false }));
    while (queueRef.current.length > 0) {
      if (!navigator.onLine) {
        setJob((j) => ({ ...j, running: false, offline: true }));
        return; // online 이벤트에서 다시 시작
      }
      const file = queueRef.current[0];
      try {
        const result = await uploadOne(file, uploaderName);
        setJob((j) => ({
          ...j,
          done: j.done + 1,
          duplicates: j.duplicates + (result.duplicate && !result.alreadyUploaded ? 1 : 0),
          lowRes: j.lowRes + (result.lowRes && !result.alreadyUploaded ? 1 : 0),
          skipped: j.skipped + (result.alreadyUploaded ? 1 : 0),
        }));
      } catch (e) {
        if (e.code === 'NETWORK_ERROR') {
          setJob((j) => ({ ...j, running: false, offline: true }));
          return; // 큐에 남겨 두고 연결되면 이어서
        }
        if (['INVITE_REVOKED', 'INVITE_EXPIRED', 'GATHER_CLOSED', 'INVITE_NOT_FOUND'].includes(e.code)) {
          queueRef.current = [];
          setJob((j) => ({ ...j, running: false, fatal: e.message }));
          info.refetch();
          return;
        }
        setJob((j) => ({ ...j, failed: j.failed + 1 }));
      }
      queueRef.current.shift();
    }
    setJob((j) => ({ ...j, running: false }));
    queryClient.invalidateQueries({ queryKey: gatherKeys.join(token) });
  }

  const pick = () => {
    if (!name.trim()) {
      setNameError('누가 올리시는지 이름을 먼저 적어주세요.');
      return;
    }
    setNameError(null);
    saveName(name.trim());
    inputRef.current?.click();
  };

  const onFiles = (e) => {
    const files = [...(e.target.files ?? [])].filter((f) => f.type.startsWith('image/'));
    e.target.value = '';
    if (files.length === 0) return;
    if (!name.trim()) {
      setNameError('누가 올리시는지 이름을 먼저 적어주세요.');
      return;
    }
    queueRef.current.push(...files);
    setJob((j) =>
      j && (j.running || j.offline)
        ? { ...j, total: j.total + files.length }
        : { total: files.length, done: 0, failed: 0, duplicates: 0, lowRes: 0, skipped: 0, running: true },
    );
    if (!runningRef.current) runQueue();
  };

  const removePhoto = async (photoId) => {
    await deleteFamilyPhoto(token, photoId, guestKey);
    queryClient.invalidateQueries({ queryKey: gatherKeys.join(token) });
  };

  if (info.isPending) {
    return (
      <main className="join">
        <p className="join__brand">RE</p>
        <p className="page__desc">불러오는 중…</p>
      </main>
    );
  }

  if (info.isError) {
    return (
      <main className="join">
        <p className="join__brand">RE</p>
        <h1 className="join__title">링크를 열 수 없어요</h1>
        <p className="join__lead">{info.error.message}</p>
      </main>
    );
  }

  const d = info.data;
  const finished = job && !job.running && !job.offline && job.done + job.failed >= job.total;

  return (
    <main className="join">
      <p className="join__brand">RE</p>
      <p className="join__owner">{d.ownerName}님이 사진을 모으고 있어요</p>
      <h1 className="join__title">{d.projectTitle}</h1>
      <p className="join__lead">
        앱을 깔지 않아도 돼요.
        <br />
        가지고 계신 옛날 사진을 올려주세요.
      </p>

      <div className="field join__name">
        <label className="field__label" htmlFor="join-name">
          누가 올리시나요?
        </label>
        <input
          id="join-name"
          className="input"
          value={name}
          maxLength={20}
          placeholder="예) 누나, 큰이모"
          onChange={(e) => setName(e.target.value)}
          disabled={job?.running}
        />
        <span className="field__hint">이름만 적으면 돼요. 회원가입은 없습니다.</span>
        {nameError && (
          <span className="field__error" role="alert">
            {nameError}
          </span>
        )}
      </div>

      <button type="button" className="join__drop" onClick={pick}>
        <Icon name="camera" size={34} strokeWidth={1.6} />
        <span className="join__drop-title">사진 고르기</span>
        <span className="join__drop-hint">여러 장 한 번에 선택할 수 있어요</span>
      </button>
      <input ref={inputRef} type="file" accept="image/*" multiple hidden onChange={onFiles} />

      {job && (
        <div className="card join__progress" role="status" aria-live="polite">
          <ProgressBar value={job.total ? job.done / job.total : 0} label={`${job.done} / ${job.total}`} />
          <p className="text-xs muted">
            {job.fatal
              ? job.fatal
              : job.offline
                ? '인터넷이 끊겼어요. 연결되면 남은 사진을 이어서 올려요.'
                : job.running
                  ? '올리는 중이에요 · 창을 닫았다가 다시 골라도 올린 사진은 건너뛰어요'
                  : finished && job.done > 0
                    ? '다 올렸어요. 고마워요!'
                    : ''}
          </p>
          {finished && job.duplicates > 0 && <p className="text-xs">이미 있는 사진 {job.duplicates}장은 자동으로 하나로 합쳤어요.</p>}
          {finished && job.lowRes > 0 && (
            <p className="text-xs">화질이 낮은 사진이 {job.lowRes}장 있어요. 크게 인쇄하면 흐릴 수 있어 작은 칸에 넣을게요.</p>
          )}
          {finished && job.failed > 0 && <p className="field__error">{job.failed}장은 올리지 못했어요. 다시 골라 주세요.</p>}
        </div>
      )}

      {d.myCount > 0 && (
        <section className="join__mine">
          <h2 className="section-title">내가 올린 사진 {d.myCount}장</h2>
          <div className="join__grid">
            {d.myPhotos.map((p) => (
              <div key={p.id} className="join__thumb">
                <PhotoTile tone={p.tone} src={p.thumbUrl} className="join__thumb-tile" />
                <button type="button" className="join__thumb-del" onClick={() => removePhoto(p.id)} aria-label="이 사진 지우기">
                  <Icon name="close" size={12} strokeWidth={2.6} />
                </button>
              </div>
            ))}
          </div>
          <p className="text-xs muted">내가 올린 사진만 지울 수 있어요.</p>
        </section>
      )}
    </main>
  );
}
