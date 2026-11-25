// 마이크 녹음 + 실시간 자막(브라우저 음성인식) + 파형용 분석기를 한데 묶은 훅.
// 마이크는 start() 를 눌러야만 켜진다. stop() 은 녹음 파일과 지금까지의 자막을 돌려준다.
import { useEffect, useRef, useState } from 'react';

export function useRecorder() {
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [sec, setSec] = useState(0);
  const [micError, setMicError] = useState('');
  const [transcript, setTranscript] = useState('');

  const recRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const speechRef = useRef(null);
  const analyserRef = useRef(null);
  const ctxRef = useRef(null);
  const mountedRef = useRef(true);
  const textRef = useRef('');
  const secRef = useRef(0);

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
    ctxRef.current?.close().catch(() => {});
    ctxRef.current = null;
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; teardown(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mountedRef.current) { stream.getTracks().forEach((t) => t.stop()); return; }
      streamRef.current = stream;
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data);
      rec.start();
      recRef.current = rec;
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const an = ctx.createAnalyser();
      an.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(an);
      ctxRef.current = ctx;
      analyserRef.current = an;
      setMicError('');
      setPaused(false);
      setStarted(true);
      startSpeech();
    } catch {
      setMicError('마이크를 쓸 수 없어요. 주소창의 마이크 권한을 허용한 뒤 다시 눌러주세요.');
    }
  };

  const togglePause = () => {
    const rec = recRef.current;
    if (!rec) return;
    if (paused) { if (rec.state === 'paused') rec.resume(); startSpeech(); setPaused(false); }
    else { if (rec.state === 'recording') rec.pause(); stopSpeech(); setPaused(true); }
  };

  useEffect(() => {
    if (!started || paused) return undefined;
    const t = setInterval(() => { secRef.current += 1; setSec(secRef.current); }, 1000);
    return () => clearInterval(t);
  }, [started, paused]);

  // 녹음을 마치고 { blob, sec, text } 를 돌려준다. 녹음이 없으면 blob 은 null.
  const stop = () =>
    new Promise((resolve) => {
      const rec = recRef.current;
      stopSpeech();
      const finish = (blob) => { teardown(); setStarted(false); resolve({ blob, sec: secRef.current, text: textRef.current }); };
      if (!rec || rec.state === 'inactive') { finish(null); return; }
      rec.onstop = () => finish(new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' }));
      rec.stop();
    });

  const reset = () => {
    textRef.current = '';
    secRef.current = 0;
    setTranscript('');
    setSec(0);
    setPaused(false);
    setStarted(false);
  };

  return { started, paused, sec, micError, transcript, analyserRef, start, togglePause, stop, reset };
}
