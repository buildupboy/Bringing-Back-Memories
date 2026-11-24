import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createMemoryQuestions } from '../../api/photo.api.js';
import { AlbumButton, AlbumPage } from './AlbumUI.jsx';
import { albumDraft } from './albumDraft.js';
import { AlbumPhotoFocus, NoAlbumPhotos, useAlbumPhoto } from './AlbumStage3UI.jsx';
import { MEMORY_QUESTIONS } from './albumQuestions.js';
import { SubtleButton } from './AlbumStage2UI.jsx';

export default function AlbumQuestionsPage() {
  const navigate = useNavigate();
  const { draft, photos, photo, index, selectPhoto } = useAlbumPhoto();
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState('');
  if (!photo) return <NoAlbumPhotos />;
  const aiQuestions = draft.aiQuestions[photo.id] || [];
  const questions = [...aiQuestions, ...MEMORY_QUESTIONS];
  const chosen = draft.questionChoices[photo.id] || questions[0].id;
  const info = draft.photoInfo[photo.id] || {};
  async function askAi() {
    setAsking(true); setAskError('');
    try {
      const result = await createMemoryQuestions({ title: info.title, date: info.date, place: info.place, people: info.people });
      albumDraft.setAiQuestions(photo.id, result.questions);
    } catch (error) {
      setAskError(error.status === 401 ? '로그인 후에 AI 질문을 만들 수 있어요. 아래 기본 질문을 사용해 주세요.' : error.message || '질문을 만들지 못했어요.');
    } finally { setAsking(false); }
  }
  const answer = draft.answers[photo.id]?.[chosen] || '';
  const toQr = () => navigate(`/album/qr?photo=${encodeURIComponent(photo.id)}`);
  const continueFlow = () => index < photos.length - 1 ? selectPhoto(photos[index + 1].id) : toQr();

  return (
    <AlbumPage title="이 사진에는 어떤 이야기가 있나요?" intro="미리 준비한 질문 중 하나를 골라 답해 보세요. 질문과 답변은 선택 사항이에요." onBack={() => navigate('/album/content')} topAction={<button type="button" className="album-flow__text-action" onClick={toQr}>건너뛰기</button>} footer={<AlbumButton onClick={continueFlow}>{index < photos.length - 1 ? '답변 저장하고 계속하기' : '목소리 QR 연결로 계속'}</AlbumButton>}>
      <AlbumPhotoFocus photo={photo} index={index} total={photos.length} onPrevious={() => selectPhoto(photos[index - 1].id)} onNext={() => selectPhoto(photos[index + 1].id)} />
      <section className="album-stage__section"><h2>사진 정보 <small className="album-stage__muted">(선택)</small></h2>
        <label className="album-stage__field">사진 제목<input maxLength="80" value={info.title || ''} onChange={(event) => albumDraft.setPhotoInfo(photo.id, 'title', event.target.value)} placeholder="예: 우리 가족의 여름 여행" /></label>
        <label className="album-stage__field">촬영 날짜<input type="date" value={info.date || ''} onChange={(event) => albumDraft.setPhotoInfo(photo.id, 'date', event.target.value)} /></label>
        <label className="album-stage__field">촬영 장소<input maxLength="100" value={info.place || ''} onChange={(event) => albumDraft.setPhotoInfo(photo.id, 'place', event.target.value)} placeholder="예: 부산 해운대" /></label>
        <label className="album-stage__field">사진 속 인물<input maxLength="120" value={info.people || ''} onChange={(event) => albumDraft.setPhotoInfo(photo.id, 'people', event.target.value)} placeholder="예: 엄마, 아빠, 나" /></label>
        <p className="album-stage__muted">제목은 앨범 페이지의 짧은 캡션으로 쓰이고, 입력한 정보는 AI 맞춤 질문에도 활용돼요.</p>
      </section>
      <section className="album-stage__section"><h2>기억을 돕는 질문</h2><p className="album-stage__muted">{aiQuestions.length ? '입력한 사진 정보로 만든 AI 질문과 기본 질문이에요.' : '기본 질문이에요. 사진 정보를 입력했다면 AI가 맞춤 질문을 만들어 줘요.'}</p><SubtleButton onClick={askAi} disabled={asking}>{asking ? '질문 만드는 중…' : aiQuestions.length ? 'AI 질문 다시 만들기' : 'AI 맞춤 질문 만들기'}</SubtleButton>{askError && <p className="album-stage__error" role="alert">{askError}</p>}<div className="album-story__questions">{questions.map((question) => <button key={question.id} type="button" className={`album-story__question${chosen === question.id ? ' is-selected' : ''}`} aria-pressed={chosen === question.id} onClick={() => albumDraft.chooseQuestion(photo.id, question.id)}>{question.text}<span aria-hidden="true">{chosen === question.id ? '✓' : ''}</span></button>)}</div></section>
      <label className="album-stage__field">선택한 질문의 답변<textarea maxLength="2000" value={answer} onChange={(event) => albumDraft.setAnswer(photo.id, chosen, event.target.value)} placeholder="떠오르는 이야기를 적어 주세요" /></label>
      <p className="album-flow__note">답변은 사진과 질문별로 저장돼요. 목소리는 이후 목소리 QR 설정에서 녹음할 수 있어요.</p>
    </AlbumPage>
  );
}
