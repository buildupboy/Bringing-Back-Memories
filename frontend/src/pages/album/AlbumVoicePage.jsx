import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useNavigate } from './albumNavigate.js';
import { AlbumButton, AlbumPage, showAlbumToast } from './AlbumUI.jsx';
import { createMemoryQuestions } from '../../api/photo.api.js';
import { albumDraft, useAlbumDraft } from './albumDraft.js';
import { MEMORY_QUESTIONS } from './albumQuestions.js';
import { AlbumPhotoFocus, NoAlbumPhotos, useAlbumPhoto } from './AlbumStage3UI.jsx';
import { SubtleButton } from './AlbumStage2UI.jsx';

export function formatDuration(seconds) {
  const safe = Math.max(0, Math.floor(seconds || 0));
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}

export default function AlbumVoicePage() {
  const navigate = useNavigate();
  const fromQr = useLocation().state?.from === 'qr'; // 목소리 QR 연결 화면에서 왔으면 그리로, 아니면 추억 담기 화면으로 돌아간다.
  const draftForPhotos = useAlbumDraft();
  // 목소리 QR 을 달기로 고른 사진만 보여 준다. 고른 사진이 없으면(예: 연결 화면에서 바로 온 경우) 전체 사진을 쓴다.
  const { draft, photos, photo, index, selectPhoto } = useAlbumPhoto({ only: draftForPhotos.voiceQrPhotoIds.length ? draftForPhotos.voiceQrPhotoIds : undefined });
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
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const supported = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';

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
        ? '마이크 사용이 허용되지 않았어요. 설정에서 마이크 권한을 허용하거나 이 단계를 건너뛰세요.'
        : '마이크를 사용할 수 없어요. 마이크 연결을 확인해 주세요.');
      setPhase('idle');
    }
  }

  function stopRecording() {
    if (recorderRef.current?.state === 'recording') { setPhase('processing'); recorderRef.current.stop(); }
  }

  function saveRecording() {
    if (!blobRef.current || !photo) return;
    const id = albumDraft.saveRecording(photo.id, blobRef.current, seconds);
    if (!id) { setError('녹음을 저장하지 못했어요. 다시 시도해 주세요.'); return; }
    discardTemporary();
    navigate(`/album/voice/text?photo=${encodeURIComponent(photo.id)}&recording=${encodeURIComponent(id)}`);
  }

  function changePhoto(id) { discardTemporary(); setError(''); selectPhoto(id); }
  const aiQuestions = (photo && draft.aiQuestions[photo.id]) || [];
  const questions = [...aiQuestions, ...MEMORY_QUESTIONS];
  const chosen = (photo && draft.questionChoices[photo.id]) || questions[0].id;
  const info = (photo && draft.photoInfo[photo.id]) || {};
  const answer = (photo && draft.answers[photo.id]?.[chosen]) || '';
  async function askAi() {
    setAsking(true); setAskError('');
    try {
      const result = await createMemoryQuestions({ title: info.title, date: info.date, place: info.place, people: info.people });
      albumDraft.setAiQuestions(photo.id, result.questions);
    } catch (reason) {
      setAskError(reason.status === 401 ? '로그인 후에 AI 질문을 만들 수 있어요. 아래 기본 질문을 사용해 주세요.' : reason.message || '질문을 만들지 못했어요.');
    } finally { setAsking(false); }
  }
  const saved = draft.recordings.filter((item) => item.photoId === photo?.id);
  if (!photo) return <NoAlbumPhotos />;
  const toQr = () => (fromQr ? navigate(`/album/qr?photo=${encodeURIComponent(photo.id)}`) : navigate('/album/voice/select'));

  return (
    <AlbumPage title="목소리로 추억 남기기" intro="질문을 보고 답변을 미리 적어 두었다가, 그 내용을 떠올리며 목소리로 녹음해 보세요. 이 단계는 선택 사항이에요." onBeforeBack={discardTemporary} onBack={toQr} topAction={<button type="button" className="album-flow__text-action" onClick={() => { discardTemporary(); toQr(); }}>건너뛰기</button>} footer={phase === 'ready' ? <AlbumButton onClick={saveRecording}>녹음 저장하고 텍스트 확인</AlbumButton> : <div className="album-story__footer-stack"><AlbumButton disabled={phase === 'requesting' || phase === 'recording' || phase === 'processing'} onClick={() => { const rid = draft.qrLinks[photo.id] || saved[saved.length - 1]?.id; navigate(rid ? `/album/qr?photo=${encodeURIComponent(photo.id)}&recording=${encodeURIComponent(rid)}` : '/album/qr'); }}>다음 단계 · 목소리 QR 연결하기</AlbumButton><button type="button" className="album-story__ghost-button" disabled={phase === 'requesting' || phase === 'recording' || phase === 'processing'} onClick={() => { discardTemporary(); toQr(); }}><span aria-hidden="true">↺</span>{fromQr ? '목소리 QR 연결로 돌아가기' : '사진 다시 고르기'}</button></div>}>
      <AlbumPhotoFocus photo={photo} index={index} total={photos.length} onPrevious={() => changePhoto(photos[index - 1].id)} onNext={() => changePhoto(photos[index + 1].id)} />
      <section className="album-story__recorder album-stage__card">
        <h2>녹음</h2>
        <strong className="album-story__timer">{formatDuration(seconds)}</strong>
        <p>{phase === 'requesting' ? '마이크 권한을 확인하고 있어요.' : phase === 'recording' ? '녹음 중이에요. 끝나면 중지를 눌러 주세요.' : phase === 'processing' ? '녹음을 정리하고 있어요.' : phase === 'ready' ? '녹음을 들어보고 저장할 수 있어요.' : '시작을 누르면 마이크 사용 권한을 물어봐요.'}</p>
        {!supported && <p className="album-stage__error">이 기기에서는 녹음을 지원하지 않아요. 다음 단계로 진행할 수 있어요.</p>}
        {error && <p className="album-stage__error" role="alert">{error}</p>}
        <div className="album-stage__actions">
          {phase === 'recording' ? <SubtleButton onClick={stopRecording}>■ 녹음 중지</SubtleButton> : <SubtleButton disabled={!supported || phase === 'requesting' || phase === 'processing'} onClick={startRecording}>{phase === 'ready' ? '다시 녹음' : '● 녹음 시작'}</SubtleButton>}
        </div>
        {previewUrl && <audio controls src={previewUrl} className="album-story__audio" aria-label="방금 녹음한 목소리 재생" />}
      </section>
      <details className="album-stage__section album-story__info"><summary><span className="album-story__info-title"><strong>사진 정보</strong><small>제목·날짜·장소·인물 (선택)</small></span><span className="album-story__info-chevron" aria-hidden="true" /></summary>
        <label className="album-stage__field">사진 제목<input maxLength="80" value={info.title || ''} onChange={(event) => albumDraft.setPhotoInfo(photo.id, 'title', event.target.value)} placeholder="예: 우리 가족의 여름 여행" /></label>
        <label className="album-stage__field">촬영 날짜<input type="date" value={info.date || ''} onChange={(event) => albumDraft.setPhotoInfo(photo.id, 'date', event.target.value)} /></label>
        <label className="album-stage__field">촬영 장소<input maxLength="100" value={info.place || ''} onChange={(event) => albumDraft.setPhotoInfo(photo.id, 'place', event.target.value)} placeholder="예: 부산 해운대" /></label>
        <label className="album-stage__field">사진 속 인물<input maxLength="120" value={info.people || ''} onChange={(event) => albumDraft.setPhotoInfo(photo.id, 'people', event.target.value)} placeholder="예: 엄마, 아빠, 나" /></label>
        <p className="album-stage__muted">제목은 앨범 페이지의 짧은 캡션으로 쓰이고, 입력한 정보는 AI 맞춤 질문에도 활용돼요.</p>
      </details>
      <details className="album-stage__section album-story__info">
        <summary><span className="album-story__info-title"><strong>기억을 돕는 질문·답변 메모</strong><small>녹음 전에 떠올려 보세요 (선택)</small></span><span className="album-story__info-chevron" aria-hidden="true" /></summary>
        <section className="album-stage__section"><h2>기억을 돕는 질문</h2><p className="album-stage__muted">{aiQuestions.length ? '입력한 사진 정보로 만든 AI 질문과 기본 질문이에요.' : '기본 질문이에요. 사진 정보를 입력했다면 AI가 맞춤 질문을 만들어 줘요.'}</p><SubtleButton onClick={askAi} disabled={asking}>{asking ? '질문 만드는 중…' : aiQuestions.length ? 'AI 질문 다시 만들기' : 'AI 맞춤 질문 만들기'}</SubtleButton>{askError && <p className="album-stage__error" role="alert">{askError}</p>}<div className="album-story__questions">{questions.map((question) => <button key={question.id} type="button" className={`album-story__question${chosen === question.id ? ' is-selected' : ''}`} aria-pressed={chosen === question.id} onClick={() => albumDraft.chooseQuestion(photo.id, question.id)}>{question.text}<span aria-hidden="true">{chosen === question.id ? '✓' : ''}</span></button>)}</div></section>
        <label className="album-stage__field">답변 메모 <small className="album-stage__muted">(녹음할 때 보고 읽을 수 있어요)</small><textarea maxLength="2000" value={answer} onChange={(event) => albumDraft.setAnswer(photo.id, chosen, event.target.value)} placeholder="떠오르는 이야기를 미리 적어 두고, 아래 녹음에서 말해 보세요" /></label>
      </details>
      {saved.length > 0 && <section className="album-stage__section"><h2>이 사진에 저장한 녹음</h2>{saved.map((item, itemIndex) => <div key={item.id} className="album-stage__card album-story__saved"><strong>녹음 {itemIndex + 1} · {formatDuration(item.duration)}</strong><audio controls src={item.url} className="album-story__audio" aria-label={`저장한 녹음 ${itemIndex + 1} 재생`} /><SubtleButton onClick={() => navigate(`/album/voice/text?photo=${encodeURIComponent(photo.id)}&recording=${encodeURIComponent(item.id)}`)}>텍스트 확인</SubtleButton></div>)}</section>}
      {(() => {
        const others = draft.recordings.filter((item) => item.photoId !== photo.id);
        if (!others.length) return null;
        const linkedId = draft.qrLinks[photo.id];
        return (
          <section className="album-stage__section"><h2>다른 사진의 녹음 가져오기</h2><p className="album-stage__muted">다른 사진에 남긴 목소리를 이 사진에도 그대로 쓸 수 있어요.</p>
            {others.map((item) => { const source = draft.photos.find((candidate) => candidate.id === item.photoId); const used = linkedId === item.id; return (
              <div key={item.id} className="album-stage__card album-story__saved"><strong>‘{draft.photoInfo[source?.id]?.title || source?.name || '사진'}’ 사진의 녹음 · {formatDuration(item.duration)}</strong><audio controls src={item.url} className="album-story__audio" aria-label="다른 사진의 녹음 재생" />
                <SubtleButton disabled={used} onClick={() => { albumDraft.setQrLink(photo.id, item.id); showAlbumToast('이 사진에 녹음을 가져왔어요.'); }}>{used ? '가져온 녹음' : '이 사진에 가져오기'}</SubtleButton></div>
            ); })}
          </section>
        );
      })()}
      <p className="album-flow__note">녹음한 목소리는 사진과 연결하면 앨범에 담겨요.</p>
    </AlbumPage>
  );
}
