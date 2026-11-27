// R-10 질문식 글쓰기 · R-11 말로 설명하기 · R-12 녹음 결과 요약
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { analyzeWritten, transcribeAudio } from '../../api/recipe.api.js';
import GapClip, { GapScenePicker } from './GapClip.jsx';
import { useRecipe } from './RecipeContext.jsx';
import { GAP, getGapSet, QUESTIONS, VOICE_PROMPTS, VOICE_STAGES } from './mock.js';
import { Body, Btn, Foot, Icon, RHeader, Screen, Wave } from './ui.jsx';

// 소리가 안 들려 AI 가 장면을 모르는 구간: 영상을 다시 보고 사용자가 장면 종류를 고른 뒤에야 질문이 시작된다.
function GapSceneStep({ title }) {
  return (
    <Screen>
      <RHeader title={title} left="close" />
      <Body>
        <GapClip defaultOpen />
        <GapScenePicker />
      </Body>
    </Screen>
  );
}

// 글쓰기 질문 번호 → 말로 설명하기 단계 번호 (0 준비 · 1 재료 · 2 손질 · 3 조리 · 5 마무리)
//   질문: 0 누가 · 1 몇 명 · 2 재료 · 3 순서 · 4 비법 · 5 추억
const WRITE_TO_VOICE = [0, 0, 1, 3, 5, 5];

/* ---------- R-10 ---------- */
export function WritePage() {
  // 영상 정리에서 "글로 보충"으로 들어오면 그 구간에 맞는 질문만 묻는다.
  const gap = Boolean(useLocation().state?.gap);
  const { gapScene } = useRecipe();
  if (gap && !gapScene) return <GapSceneStep title="빠진 부분 글로 보충" />;
  return <WriteForm key={gap ? gapScene : 'normal'} gap={gap} />;
}

function WriteForm({ gap }) {
  const navigate = useNavigate();
  const { gapScene, setGapDone, markSource, applyWritten, setWrittenText, aiBacked, writeDrafts, setWriteDraft } = useRecipe();
  const QS = gap ? getGapSet(gapScene).questions : QUESTIONS;
  // 쓰던 답과 질문 번호는 계속 저장해 둔다: "말로 할래요" 녹음 화면에 갔다 와도 처음 질문으로 돌아가지 않는다.
  // (레시피 이름은 레시피 추가 화면에서 이미 적었으므로 여기서 다시 묻지 않는다)
  const draftKey = gap ? `gap-${gapScene}` : 'normal';
  const draft = writeDrafts[draftKey];
  const [i, setI] = useState(draft?.i ?? 0);
  const [answers, setAnswers] = useState(() => (draft?.answers?.length === QS.length ? draft.answers : QS.map(() => '')));
  useEffect(() => {
    setWriteDraft(draftKey, { answers, i });
  }, [answers, i]); // eslint-disable-line react-hooks/exhaustive-deps
  const q = QS[i];
  const set = (v) => setAnswers((a) => a.map((x, k) => (k === i ? v : x)));
  const canNext = !q.req || answers[i].trim().length > 0;
  // 질문 순서: 0 누가 · 1 몇 명 · 2 재료 · 3 순서 · 4 비법 · 5 추억
  const found = gap ? 0 : answers[2].split(/[,\n]/).filter((s) => s.trim()).length;
  const last = i === QS.length - 1;
  // 끝내기: 영상 보충이면 영상 정리로, 아니면 쓴 글을 자료로 담고(영상·메모·녹음이 없으면 글에서 재료·순서를 뽑아) AI 정리로
  const [busy, setBusy] = useState(false);
  const finish = async () => {
    if (busy) return;
    if (gap) {
      setGapDone(true); // 소리가 작던 구간을 채웠으니 정리 결과에서 안내가 사라진다
    } else {
      markSource('write');
      const a = { servings: answers[1], ingredients: answers[2], steps: answers[3] };
      setWrittenText(a); // 영상·메모·녹음과 섞일 때 AI 가 합치는 원문
      if (!aiBacked) {
        setBusy(true);
        let parsed = null;
        try {
          parsed = await analyzeWritten(a); // 서버의 AI 가 재료·순서를 정리
        } catch {
          // 서버가 꺼져 있거나 AI 키가 없으면 기본 규칙으로 나눈다
        }
        applyWritten(a, parsed);
        setBusy(false);
      }
    }
    setWriteDraft(draftKey, null);
    navigate(gap ? '/recipe/video/organize' : '/recipe/collect');
  };

  return (
    <Screen>
      <RHeader title={gap ? '빠진 부분 글로 보충' : '질문에 답하며 쓰기'} left="close" right={`${i + 1} / ${QS.length}`} />
      <Body>
        {gap && <GapClip />}
        <div className="r-bar" aria-hidden="true"><i style={{ width: `${((i + 1) / QS.length) * 100}%` }} /></div>

        {answers.slice(0, i).map((a, k) => (
          <button key={k} type="button" className="r-card r-row r-row--between" style={{ padding: '10px 16px', textAlign: 'left' }} onClick={() => setI(k)}>
            <span className="r-small">{QS[k].q}</span>
            <b style={{ maxWidth: '45%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a || '건너뜀'}</b>
          </button>
        ))}

        <div>
          <p className="r-eyebrow">질문 {i + 1}{q.req && ' · 필수'}</p>
          <h2 className="r-h1" style={{ marginTop: 6 }}>{q.q}</h2>
        </div>
        {q.area ? (
          <textarea className="r-field" rows={6} placeholder={q.ph} value={answers[i]} onChange={(e) => set(e.target.value)} />
        ) : (
          <input className="r-field" placeholder={q.ph} value={answers[i]} onChange={(e) => set(e.target.value)} />
        )}
        {!gap && i === 2 && found > 0 && (
          <div className="r-notice r-notice--soft"><Icon name="info" size={18} /> 재료 {found}개를 찾았어요 · 양이 모호한 것은 나중에 확인해요</div>
        )}
        <div className="r-chips">
          <button type="button" className="r-chip r-chip--line" onClick={() => set(q.ph.replace('예) ', ''))}>예시 보기</button>
          <button type="button" className="r-chip r-chip--line" onClick={() => navigate('/recipe/voice', { state: { gap, start: gap ? 0 : WRITE_TO_VOICE[i] ?? 0 } })}>말로 할래요</button>
          {/* 마지막 질문에서는 건너뛰면 곧바로 끝낸다 (예전에는 아무 일도 없었다) */}
          {!q.req && <button type="button" className="r-chip r-chip--line" onClick={() => (last ? finish() : setI((n) => n + 1))}>잘 모르겠어요</button>}
        </div>
      </Body>
      <Foot>
        <div className="r-foot__row">
          <Btn kind="ghost" disabled={i === 0} onClick={() => setI((n) => n - 1)}>이전</Btn>
          <Btn
            disabled={!canNext || busy}
            onClick={() => (last ? finish() : setI((n) => n + 1))}
          >
            {busy ? 'AI가 정리하는 중…' : last ? (gap ? '보충 완료' : '다음: 자료 모으기') : '다음 질문'}
          </Btn>
        </div>
      </Foot>
    </Screen>
  );
}

/* ---------- R-11 ---------- */
export function VoicePage() {
  const state = useLocation().state;
  const gap = Boolean(state?.gap);
  const { gapScene } = useRecipe();
  if (gap && !gapScene) return <GapSceneStep title="빠진 부분 말로 보충" />;
  // 글쓰기 화면에서 "말로 할래요"로 왔으면 그 질문에 해당하는 단계부터 시작한다 (예: 조리 순서 질문 → 조리 단계)
  const start = gap ? 0 : (state?.start ?? 0);
  return <VoiceRecorder key={gap ? gapScene : `normal-${start}`} gap={gap} start={start} />;
}

// 음성 크기에 따라 막대 높이가 실시간으로 바뀌는 파형. 마이크 입력(AnalyserNode)의 크기를 오른쪽에서 왼쪽으로 흘려 보낸다.
export function LiveWave({ analyserRef, active, n = 36, tall = 44 }) {
  const [bars, setBars] = useState(() => Array(n).fill(0));
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const buf = new Uint8Array(512);
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      if (now - last < 60) return; // 약 16fps 면 충분하다
      last = now;
      let level = 0;
      const an = analyserRef.current;
      if (active && an) {
        an.getByteTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i += 1) {
          const v = (buf[i] - 128) / 128;
          sum += v * v;
        }
        level = Math.min(1, Math.sqrt(sum / buf.length) * 5); // 말소리 RMS(대개 0.02~0.2)를 0~1 로
      }
      setBars((b) => [...b.slice(1), level]);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, analyserRef]);
  return (
    <div className="r-wave r-wave--fill" aria-hidden="true" style={{ height: tall, justifyContent: 'space-between' }}>
      {bars.map((v, i) => (
        <i key={i} style={{ height: `${8 + v * 92}%`, transition: 'height 60ms linear' }} />
      ))}
    </div>
  );
}

function VoiceRecorder({ gap, start = 0 }) {
  const navigate = useNavigate();
  const [started, setStarted] = useState(false); // 사용자가 마이크 버튼을 눌러야 녹음이 시작된다
  const [step, setStep] = useState(start);
  const [paused, setPaused] = useState(false);
  const [sec, setSec] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const [micError, setMicError] = useState('');
  const [transcript, setTranscript] = useState('');
  const { setVoiceRecording, setVoiceTranscript } = useRecipe();
  const { gapScene } = useRecipe();
  // 녹음을 서버 AI 가 글로 옮기는 상태: 'loading' | 'done' | 'fallback'(서버 실패 → 브라우저 자동 자막 사용)
  const [stt, setStt] = useState('loading');
  const [heard, setHeard] = useState('');
  const gapSet = gap ? getGapSet(gapScene) : null;
  const PROMPTS = gapSet ? gapSet.prompts : VOICE_PROMPTS;
  const STAGES = gapSet ? gapSet.stages : VOICE_STAGES;
  const p = PROMPTS[step];

  // 실제 녹음: MediaRecorder 로 마이크를 저장하고, 브라우저 음성인식(Web Speech)이 있으면 실시간 자막을 띄운다.
  const recRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const speechRef = useRef(null);
  const analyserRef = useRef(null);
  const audioCtxRef = useRef(null);
  const mountedRef = useRef(true);
  const textRef = useRef(''); // 음성인식이 끊겼다 다시 시작해도 이어 붙이려고 지금까지의 글을 보관

  const stopSpeech = () => {
    const r = speechRef.current;
    speechRef.current = null;
    try { r?.stop(); } catch { /* 이미 멈춤 */ }
  };
  const startSpeech = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR || speechRef.current) return;
    const r = new SR();
    r.lang = 'ko-KR';
    r.continuous = true;
    r.interimResults = true;
    const base = textRef.current;
    r.onresult = (e) => {
      let t = '';
      for (let i = 0; i < e.results.length; i += 1) t += e.results[i][0].transcript;
      textRef.current = `${base} ${t}`.trim();
      setTranscript(textRef.current);
    };
    r.onend = () => {
      if (speechRef.current === r) { speechRef.current = null; startSpeech(); } // 무음이면 브라우저가 끊으므로 이어서 재시작
    };
    speechRef.current = r;
    try { r.start(); } catch { speechRef.current = null; }
  };
  const teardown = () => {
    stopSpeech();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    recRef.current = null;
    analyserRef.current = null;
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
  };
  const stopRecording = () =>
    new Promise((resolve) => {
      const rec = recRef.current;
      stopSpeech();
      if (!rec || rec.state === 'inactive') { teardown(); resolve(null); return; }
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        teardown();
        resolve(blob);
      };
      rec.stop();
    });

  // 마이크는 사용자가 버튼을 눌러야 켠다. (들어오자마자 자동으로 켜지지 않는다)
  const startRec = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mountedRef.current) { stream.getTracks().forEach((t) => t.stop()); return; }
      streamRef.current = stream;
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data);
      rec.start();
      recRef.current = rec;
      // 파형용: 입력 소리 크기를 읽는다
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const an = ctx.createAnalyser();
      an.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(an);
      audioCtxRef.current = ctx;
      analyserRef.current = an;
      setMicError('');
      setPaused(false);
      setStarted(true);
      startSpeech();
    } catch {
      setMicError('마이크를 쓸 수 없어요. 주소창의 마이크 권한을 허용한 뒤 다시 눌러주세요.');
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; teardown(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const rec = recRef.current;
    if (paused) {
      if (rec?.state === 'recording') rec.pause();
      stopSpeech();
    } else {
      if (rec?.state === 'paused') rec.resume();
      if (rec) startSpeech();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused]);

  const finish = async () => {
    const blob = await stopRecording();
    if (blob) setVoiceRecording({ blob, sec, transcript: textRef.current });
    setHeard(textRef.current); // 서버 결과가 오기 전까지는 브라우저 자동 자막을 보여준다
    setConfirm(true);
    if (!blob) { setStt('fallback'); return; }
    setStt('loading');
    transcribeAudio(blob)
      .then(({ text }) => {
        if (!text) throw new Error('empty');
        if (mountedRef.current) setHeard(text);
        setVoiceTranscript(text);
        if (mountedRef.current) setStt('done');
      })
      .catch(() => { if (mountedRef.current) setStt('fallback'); });
  };
  const restart = () => {
    setHeard('');
    setStt('loading');
    textRef.current = '';
    setTranscript('');
    setSec(0);
    setPaused(false);
    setStarted(false);
    setStep(0);
    setConfirm(false);
  };

  useEffect(() => {
    if (!started || paused || confirm) return undefined;
    const t = setInterval(() => setSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [started, paused, confirm]);

  const time = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  if (confirm) {
    return (
      <Screen>
        <RHeader title="마지막 확인" onLeft={restart} />
        <Body>
          <div>
            <p className="r-eyebrow">{gap ? `${GAP.from}~${GAP.to} 보충 내용` : '녹음을 글로 옮겼어요'}</p>
            <h2 className="r-h1" style={{ margin: '6px 0' }}>이렇게 들었는데 맞나요?</h2>
            <p className="r-small">
              {stt === 'loading' && 'AI가 녹음을 글로 옮기는 중이에요…'}
              {stt === 'done' && '틀린 부분은 눌러서 바로 고칠 수 있어요'}
              {stt === 'fallback' && '서버 음성 인식을 쓸 수 없어 브라우저 자동 자막으로 보여드려요 · 틀린 부분은 고쳐 주세요'}
            </p>
          </div>
          <textarea
            className="r-field"
            rows={9}
            value={heard}
            placeholder={stt === 'loading' ? '받아 적는 중…' : '받아 적은 글이 없어요. 녹음은 저장됐으니 여기에 직접 적어도 돼요.'}
            readOnly={stt === 'loading'}
            onChange={(e) => setHeard(e.target.value)}
          />
        </Body>
        <Foot>
          <div className="r-foot__row">
            <Btn kind="ghost" onClick={restart}>다시 말할게요</Btn>
            <Btn
              disabled={stt === 'loading'}
              onClick={() => { setVoiceTranscript(heard.trim()); navigate('/recipe/voice/result', { state: { gap } }); }}
            >맞아요</Btn>
          </div>
        </Foot>
      </Screen>
    );
  }

  return (
    <Screen>
      <RHeader title="말로 설명하기" left="close" right={time} />
      <Body>
        <div className="r-row r-row--between" aria-label="진행 단계">
          {STAGES.map((s, k) => (
            <span key={s} className="r-small" style={{ color: k === p.stage ? 'var(--r-dark)' : undefined, fontWeight: k === p.stage ? 800 : 400 }}>{s}</span>
          ))}
        </div>
        <div className="r-bar"><i style={{ width: `${((p.stage + 1) / STAGES.length) * 100}%` }} /></div>

        {gap && <GapClip />}
        {!gap && step >= 3 && step <= 4 && (
          <div className="r-card r-card--cream">
            <p className="r-small">지금까지 말씀하신 순서</p>
            <p>1. 돼지고기를 기름에 볶기</p>
            <p>2. 신김치 넣고 같이 볶기</p>
          </div>
        )}
        {p.follow && <div className="r-notice"><Icon name="warn" size={18} /> 방금 말씀에서 양이 빠졌어요</div>}

        <div className="r-voice">
          <div className="r-voice__q">
            <p className="r-small">{p.tag}</p>
            <p className="q">“{p.q}”</p>
            {p.sub && <p className="r-small" style={{ marginTop: 8 }}>{p.sub}</p>}
          </div>
          {micError && <div className="r-notice"><Icon name="warn" size={18} /> {micError}</div>}
          <p className="r-voice__cap" aria-live="polite">
            {!started ? '아래 마이크 버튼을 누르면 녹음이 시작돼요' : paused ? '일시정지됨' : transcript ? `“…${transcript.slice(-80)}”` : p.cap}
          </p>
          <LiveWave analyserRef={analyserRef} active={started && !paused} n={36} tall={44} />
          {p.follow && (
            <div className="r-meter">
              {['밥숟가락 약 15ml', '티스푼 약 5ml', '종이컵 약 180ml', '한 줌 약 30g'].map((t) => (
                <button key={t} type="button">{t}</button>
              ))}
            </div>
          )}
          {gap ? (
            step < PROMPTS.length - 1 && <p className="r-small">다음에 물어볼 것 · {PROMPTS.slice(step + 1).map((x) => x.tag).join(' · ')}</p>
          ) : (
            <p className="r-small">다음에 물어볼 것 · 육수 양 · 끓이는 시간 · 불 세기</p>
          )}
          {/* 말하기 어려우면 같은 질문을 글로 쓰는 화면으로 돌아간다 (녹음 중이면 멈추고 나간다) */}
          <div className="r-chips">
            <button type="button" className="r-chip r-chip--line" onClick={() => navigate('/recipe/write', { state: { gap }, replace: true })}>글로 쓸래요</button>
          </div>
        </div>
      </Body>
      <Foot>
        <div className="r-voice__ctrl">
          <Btn kind="ghost" small disabled={step === 0} onClick={() => setStep((n) => n - 1)}>이전 질문</Btn>
          <button
            type="button"
            className="r-rec"
            aria-label={!started ? '녹음 시작' : paused ? '이어서 녹음' : '일시정지'}
            onClick={started ? () => setPaused((v) => !v) : startRec}
          >
            <Icon name={!started || paused ? 'mic' : 'pause'} size={28} />
          </button>
          <Btn small disabled={!started} onClick={() => (step === PROMPTS.length - 1 ? finish() : setStep((n) => n + 1))}>
            {step === PROMPTS.length - 1 ? '마무리' : '다음 단계'}
          </Btn>
        </div>
      </Foot>
    </Screen>
  );
}

/* ---------- R-12 ---------- */
export function VoiceResultPage() {
  const navigate = useNavigate();
  const [useQr, setUseQr] = useState(true);
  const { voice, setGapDone, markSource } = useRecipe();
  const gap = Boolean(useLocation().state?.gap);
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  // 재생 소리 크기를 읽어 파형을 움직인다. createMediaElementSource 는 요소당 한 번만 만들 수 있어 처음 재생할 때 연결한다.
  const analyserRef = useRef(null);
  const ctxRef = useRef(null);
  useEffect(() => () => { ctxRef.current?.close().catch(() => {}); }, []);
  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (!ctxRef.current) {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const an = ctx.createAnalyser();
      an.fftSize = 512;
      const src = ctx.createMediaElementSource(a);
      src.connect(an);
      an.connect(ctx.destination); // 연결하지 않으면 소리가 안 난다
      ctxRef.current = ctx;
      analyserRef.current = an;
    }
    ctxRef.current.resume();
    if (a.paused) a.play(); else a.pause();
  };
  const dur = voice ? `${String(Math.floor(voice.sec / 60)).padStart(2, '0')}:${String(voice.sec % 60).padStart(2, '0')}` : '08:24';
  return (
    <Screen>
      <RHeader title="녹음 결과" left={null} />
      <Body>
        <h2 className="r-h1">{'할머니 목소리로\n레시피가 완성됐어요'}</h2>
        <div className="r-card r-row">
          {voice && (
            <audio ref={audioRef} src={voice.url} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
          )}
          <button type="button" className="r-rec" style={{ width: 44, height: 44, background: 'var(--r-dark)' }} aria-label={playing ? '일시정지' : '재생'} onClick={toggle} disabled={!voice}>
            <Icon name={playing ? 'pause' : 'play'} />
          </button>
          <div className="r-grow">
            {voice ? <LiveWave analyserRef={analyserRef} active={playing} n={40} tall={28} /> : <Wave n={22} tall={28} />}
          </div>
          <b>{dur}</b>
        </div>
        {voice?.transcript && (
          <div className="r-card">
            <p className="r-small">내 말을 글로 옮긴 내용 (자동 인식 · 틀린 부분은 나중에 고칠 수 있어요)</p>
            <p>{voice.transcript}</p>
          </div>
        )}
        <ul className="r-list">
          <li><span>글로 변환</span><b>{voice?.transcript ? '완료' : '받아 적은 글 없음'}</b></li>
          <li><span>재료와 조리 순서</span><b>다음 단계에서 AI가 정리해요</b></li>
        </ul>
        <label className="r-check">
          <input type="checkbox" checked={useQr} onChange={(e) => setUseQr(e.target.checked)} />
          <span><b>이 목소리를 QR 콘텐츠로 사용</b><br /><span className="r-small">책 속 QR을 찍으면 할머니 설명을 다시 들을 수 있어요</span></span>
        </label>
      </Body>
      <Foot>
        <div className="r-foot__row">
          <Btn kind="ghost" onClick={() => navigate('/recipe/voice', { state: { gap } })}>다시 녹음</Btn>
          <Btn onClick={() => { if (gap) setGapDone(true); else markSource('voice'); navigate(gap ? '/recipe/video/organize' : '/recipe/collect'); }}>{gap ? '보충 완료' : '다음: 자료 모으기'}</Btn>
        </div>
      </Foot>
    </Screen>
  );
}
