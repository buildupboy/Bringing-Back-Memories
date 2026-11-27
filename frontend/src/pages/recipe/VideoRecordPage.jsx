// 앱 안에서 바로 요리 영상을 촬영한다. 여러 번 나눠 찍을 수 있고, 끝나면 찍은 영상들이 "올린 영상"으로 담긴다.
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useRecipe } from './RecipeContext.jsx';
import { Body, Btn, Foot, Icon, RHeader, Screen } from './ui.jsx';
import { fixWebmDuration } from './videoFix.js';

const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

// 브라우저가 녹화할 수 있는 영상 형식 중 하나를 고른다 (크롬은 webm, 사파리는 mp4)
function pickMime() {
  const list = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
  return list.find((t) => window.MediaRecorder?.isTypeSupported?.(t)) ?? '';
}

export function VideoRecordPage() {
  const navigate = useNavigate();
  const fromOrganize = useLocation().state?.fromOrganize;
  const { addPickedVideos } = useRecipe();
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const recRef = useRef(null);
  const chunksRef = useRef([]);
  const secRef = useRef(0);
  const mountedRef = useRef(true);
  const [facing, setFacing] = useState('environment'); // 휴대폰은 뒷면 카메라로 시작
  const [camOn, setCamOn] = useState(false);
  const [err, setErr] = useState('');
  const [state, setState] = useState('idle'); // idle | recording | paused
  const [sec, setSec] = useState(0);
  const [clips, setClips] = useState([]); // [{ id, blob, url, sec }]
  const [saving, setSaving] = useState(false);

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCamOn(false);
  };
  const openCam = async (mode) => {
    stopStream();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: mode } }, audio: true });
      if (!mountedRef.current || !videoRef.current) { stream.getTracks().forEach((t) => t.stop()); return; }
      streamRef.current = stream;
      videoRef.current.srcObject = stream;
      videoRef.current.play().catch(() => {});
      setErr('');
      setCamOn(true);
    } catch {
      setErr('카메라와 마이크를 쓸 수 없어요. 주소창의 권한을 허용한 뒤 다시 눌러 주세요. 이미 찍어 둔 영상은 앨범에서 고를 수 있어요.');
    }
  };
  useEffect(() => {
    mountedRef.current = true;
    openCam(facing);
    return () => {
      mountedRef.current = false;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // 촬영 시간 (일시정지 중에는 흐르지 않는다)
  useEffect(() => {
    if (state !== 'recording') return undefined;
    const t = setInterval(() => { secRef.current += 1; setSec(secRef.current); }, 1000);
    return () => clearInterval(t);
  }, [state]);

  const start = () => {
    if (!streamRef.current) return;
    const mime = pickMime();
    const rec = new MediaRecorder(streamRef.current, mime ? { mimeType: mime } : undefined);
    chunksRef.current = [];
    secRef.current = 0;
    setSec(0);
    rec.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data);
    rec.onstop = async () => {
      const type = rec.mimeType || mime || 'video/webm';
      const raw = new Blob(chunksRef.current, { type });
      const blob = await fixWebmDuration(raw, secRef.current * 1000); // 총 길이를 파일에 써 넣어 나중에 길이를 알 수 있게
      if (!mountedRef.current) return;
      setClips((l) => [...l, { id: `c${Date.now()}`, blob, url: URL.createObjectURL(blob), sec: secRef.current }]);
      setState('idle');
    };
    rec.start(1000);
    recRef.current = rec;
    setState('recording');
  };
  const stop = () => { if (recRef.current && recRef.current.state !== 'inactive') recRef.current.stop(); };
  const pauseToggle = () => {
    const rec = recRef.current;
    if (!rec) return;
    if (rec.state === 'recording') { rec.pause(); setState('paused'); }
    else if (rec.state === 'paused') { rec.resume(); setState('recording'); }
  };
  const flip = () => {
    if (state !== 'idle') return; // 촬영 중에는 카메라를 바꿀 수 없다
    const next = facing === 'environment' ? 'user' : 'environment';
    setFacing(next);
    openCam(next);
  };
  const remove = (id) => setClips((l) => { const t = l.find((c) => c.id === id); if (t) URL.revokeObjectURL(t.url); return l.filter((c) => c.id !== id); });

  const done = () => {
    if (!clips.length || saving) return;
    setSaving(true);
    stopStream();
    const ext = clips[0].blob.type.includes('mp4') ? 'mp4' : 'webm';
    const files = clips.map((c, i) => new File([c.blob], `촬영한 영상 ${i + 1}.${ext}`, { type: c.blob.type }));
    addPickedVideos(files);
    if (fromOrganize) navigate(-1);
    else navigate('/recipe/video/organize', { replace: true });
  };

  const close = () => {
    if (fromOrganize) navigate(-1);
    else navigate('/recipe/video/guide', { replace: true });
  };

  const live = state !== 'idle';
  return (
    <Screen>
      <RHeader title="영상 촬영" left="close" onLeft={close} right={live ? fmt(sec) : clips.length ? `${clips.length}개 촬영함` : undefined} />
      <Body>
        <div className="r-camera" style={{ overflow: 'hidden', minHeight: 260 }}>
          <video ref={videoRef} playsInline muted style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: camOn ? 'block' : 'none', transform: facing === 'user' ? 'scaleX(-1)' : undefined }} />
          {camOn ? (
            <span className="r-camera__hint" style={live ? { background: 'rgb(220 38 38 / .85)' } : undefined}>
              {state === 'recording' ? `● 촬영 중 ${fmt(sec)}` : state === 'paused' ? `일시정지 ${fmt(sec)}` : '가로로 세워 찍으면 더 잘 보여요'}
            </span>
          ) : (
            <div style={{ padding: 20, textAlign: 'center' }}>
              <p className="r-small" style={{ color: '#fff' }}>{err || '카메라를 켜는 중이에요…'}</p>
              {err && <Btn kind="line" small onClick={() => openCam(facing)}>카메라 다시 켜기</Btn>}
            </div>
          )}
        </div>

        {clips.length > 0 && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h3 className="r-h3">찍은 영상 {clips.length}개</h3>
            {clips.map((c, i) => (
              <div key={c.id} className="r-card r-row" style={{ gap: 12 }}>
                <video src={`${c.url}#t=0.3`} muted playsInline preload="metadata" style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 10, background: '#000', flex: 'none' }} />
                <span className="r-grow"><b>촬영한 영상 {i + 1}</b><br /><span className="r-small">{fmt(c.sec)}</span></span>
                <button type="button" className="r-link" aria-label={`촬영한 영상 ${i + 1} 지우기`} onClick={() => remove(c.id)}>지우기</button>
              </div>
            ))}
            <p className="r-small">이어서 더 찍을 수 있어요 · 여러 개를 한 레시피로 묶어 드려요</p>
          </section>
        )}
        <p className="r-small">재료 소개 → 손질 → 조리 → 완성 순서로 찍으면 레시피가 더 정확해져요. 말로 양을 설명하면서 찍어 주세요.</p>
      </Body>
      <Foot>
        <div className="r-row r-row--between" style={{ alignItems: 'center' }}>
          <button type="button" className="r-btn r-btn--ghost r-btn--sm" disabled={live || !camOn} onClick={flip}>{facing === 'environment' ? '앞 카메라' : '뒤 카메라'}</button>
          <div className="r-row" style={{ gap: 12 }}>
            {live && <button type="button" className="r-btn r-btn--ghost r-btn--sm" onClick={pauseToggle}>{state === 'paused' ? '이어서' : '일시정지'}</button>}
            <button
              type="button"
              aria-label={live ? '촬영 끝내기' : '촬영 시작'}
              disabled={!camOn}
              onClick={live ? stop : start}
              style={{ width: 64, height: 64, borderRadius: 32, border: '4px solid var(--r-dark)', background: 'var(--surface)', display: 'grid', placeItems: 'center', opacity: camOn ? 1 : 0.4 }}
            >
              <span style={{ width: live ? 24 : 40, height: live ? 24 : 40, borderRadius: live ? 6 : 20, background: '#dc2626', transition: 'all .15s' }} />
            </button>
          </div>
          <Btn small disabled={!clips.length || live || saving} onClick={done}>완료 ({clips.length})</Btn>
        </div>
      </Foot>
    </Screen>
  );
}
