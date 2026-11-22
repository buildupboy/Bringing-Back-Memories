import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlbumButton, AlbumPage } from './AlbumUI.jsx';
import { albumDraft } from './albumDraft.js';
import { AlbumPhotoFocus, NoAlbumPhotos, useAlbumPhoto } from './AlbumStage3UI.jsx';
import { SubtleButton } from './AlbumStage2UI.jsx';
import { MEMORY_QUESTIONS } from './albumQuestions.js';

export function formatDuration(seconds) {
  const safe = Math.max(0, Math.floor(seconds || 0));
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}

export default function AlbumVoicePage() {
  const navigate = useNavigate();
  const { draft, photos, photo, index, selectPhoto, params } = useAlbumPhoto();
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const timerRef = useRef(null);
  const sessionRef = useRef(0);
  const mountedRef = useRef(true);
  const previewUrlRef = useRef('');
  const blobRef = useRef(null);
  const [phase, setPhase] = useState('idle');
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const supported = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';
  const questionId = params.get('question');
  const question = MEMORY_QUESTIONS.find((item) => item.id === questionId);

  function stopTracks() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
  }

  function discardTemporary() {
    sessionRef.current += 1;
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    recorderRef.current = null;
    stopTracks();
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = '';
    blobRef.current = null;
    if (mountedRef.current) { setPreviewUrl(''); setSeconds(0); setPhase('idle'); }
  }

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; discardTemporary(); };
  }, []);

  async function startRecording() {
    if (!supported || !photo) return;
    discardTemporary();
    setError('');
    setPhase('requesting');
    const session = ++sessionRef.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mountedRef.current || sessionRef.current !== session) { stream.getTracks().forEach((track) => track.stop()); return; }
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      const chunks = [];
      const startedAt = Date.now();
      recorder.ondataavailable = (event) => { if (event.data?.size) chunks.push(event.data); };
      recorder.onerror = () => {
        sessionRef.current += 1;
        recorderRef.current = null;
        stopTracks();
        if (mountedRef.current) { setError('녹음 중 오류가 발생했어요. 다시 시도해 주세요.'); setPhase('idle'); }
      };
      recorder.onstop = () => {
        stopTracks();
        if (!mountedRef.current || sessionRef.current !== session) return;
        recorderRef.current = null;
        const blob = new Blob(chunks, { type: recorder.mimeType || chunks[0]?.type || 'audio/webm' });
        if (!blob.size) { setError('녹음 내용이 없어요. 다시 시도해 주세요.'); setPhase('idle'); return; }
        const url = URL.createObjectURL(blob);
        previewUrlRef.current = url;
        blobRef.current = blob;
        setPreviewUrl(url);
        setSeconds(Math.max(1, Math.floor((Date.now() - startedAt) / 1000)));
        setPhase('ready');
      };
      recorder.start(250);
      setPhase('recording');
      timerRef.current = setInterval(() => setSeconds(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    } catch (reason) {
      stopTracks();
      if (!mountedRef.current || sessionRef.current !== session) return;
      setError(reason?.name === 'NotAllowedError' || reason?.name === 'PermissionDeniedError'
        ? '마이크 사용이 거부되었어요. 브라우저 권한을 확인하거나 이 단계를 건너뛰세요.'
        : '마이크를 사용할 수 없어요. 기기 연결과 브라우저 지원 여부를 확인해 주세요.');
      setPhase('idle');
    }
  }

  function stopRecording() {
    if (recorderRef.current?.state === 'recording') { setPhase('processing'); recorderRef.current.stop(); }
  }

  function saveRecording() {
    if (!blobRef.current || !photo) return;
    const id = albumDraft.saveRecording(photo.id, blobRef.current, seconds, questionId);
    if (!id) { setError('녹음을 저장하지 못했어요. 다시 시도해 주세요.'); return; }
    discardTemporary();
    navigate(`/album/voice/text?photo=${encodeURIComponent(photo.id)}&recording=${encodeURIComponent(id)}`);
  }

  function changePhoto(id) { discardTemporary(); setError(''); selectPhoto(id); }
  const saved = draft.recordings.filter((item) => item.photoId === photo?.id);
  if (!photo) return <NoAlbumPhotos />;

  return (
    <AlbumPage title="목소리로 추억 남기기" intro="사진에 담긴 기억을 목소리로 녹음해 보세요. 이 단계는 선택 사항이에요." onBeforeBack={discardTemporary} onBack={() => navigate(`/album/questions?photo=${encodeURIComponent(photo.id)}`)} topAction={<button type="button" className="album-flow__text-action" onClick={() => { discardTemporary(); navigate('/album/content'); }}>건너뛰기</button>} footer={<AlbumButton disabled={phase === 'requesting' || phase === 'recording' || phase === 'processing'} onClick={phase === 'ready' ? saveRecording : () => navigate('/album/content')}>{phase === 'ready' ? '녹음 저장하고 텍스트 확인' : '추억 콘텐츠 연결로 계속'}</AlbumButton>}>
      <AlbumPhotoFocus photo={photo} index={index} total={photos.length} onPrevious={() => changePhoto(photos[index - 1].id)} onNext={() => changePhoto(photos[index + 1].id)} />
      {question && <p className="album-flow__note">선택한 질문: {question.text}</p>}
      <section className="album-story__recorder album-stage__card">
        <h2>녹음</h2>
        <strong className="album-story__timer">{formatDuration(seconds)}</strong>
        <p>{phase === 'requesting' ? '마이크 권한을 확인하고 있어요.' : phase === 'recording' ? '녹음 중이에요. 끝나면 중지를 눌러 주세요.' : phase === 'processing' ? '녹음을 정리하고 있어요.' : phase === 'ready' ? '녹음을 들어보고 저장할 수 있어요.' : '시작을 누르면 브라우저가 마이크 권한을 요청해요.'}</p>
        {!supported && <p className="album-stage__error">이 브라우저는 녹음을 지원하지 않아요. 다음 단계로 진행할 수 있어요.</p>}
        {error && <p className="album-stage__error" role="alert">{error}</p>}
        <div className="album-stage__actions">
          {phase === 'recording' ? <SubtleButton onClick={stopRecording}>■ 녹음 중지</SubtleButton> : <SubtleButton disabled={!supported || phase === 'requesting' || phase === 'processing'} onClick={startRecording}>{phase === 'ready' ? '다시 녹음' : '● 녹음 시작'}</SubtleButton>}
        </div>
        {previewUrl && <audio controls src={previewUrl} className="album-story__audio" aria-label="방금 녹음한 목소리 재생" />}
      </section>
      {saved.length > 0 && <section className="album-stage__section"><h2>이 사진에 저장한 녹음</h2>{saved.map((item, itemIndex) => <div key={item.id} className="album-stage__card album-story__saved"><strong>녹음 {itemIndex + 1} · {formatDuration(item.duration)}</strong><audio controls src={item.url} className="album-story__audio" aria-label={`저장한 녹음 ${itemIndex + 1} 재생`} /><SubtleButton onClick={() => navigate(`/album/voice/text?photo=${encodeURIComponent(photo.id)}&recording=${encodeURIComponent(item.id)}`)}>텍스트 확인</SubtleButton></div>)}</section>}
      <p className="album-flow__note">녹음 파일은 현재 브라우저 세션에서만 보관되며 서버에 전송되지 않아요.</p>
    </AlbumPage>
  );
}
