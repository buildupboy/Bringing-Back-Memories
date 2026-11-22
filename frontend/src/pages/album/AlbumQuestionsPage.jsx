import { useNavigate } from 'react-router-dom';
import { AlbumButton, AlbumPage } from './AlbumUI.jsx';
import { albumDraft } from './albumDraft.js';
import { AlbumPhotoFocus, NoAlbumPhotos, useAlbumPhoto } from './AlbumStage3UI.jsx';
import { MEMORY_QUESTIONS } from './albumQuestions.js';
import { SubtleButton } from './AlbumStage2UI.jsx';

export default function AlbumQuestionsPage() {
  const navigate = useNavigate();
  const { draft, photos, photo, index, selectPhoto } = useAlbumPhoto();
  if (!photo) return <NoAlbumPhotos />;
  const chosen = draft.questionChoices[photo.id] || MEMORY_QUESTIONS[0].id;
  const answer = draft.answers[photo.id]?.[chosen] || '';
  const toVoice = () => navigate(`/album/voice?photo=${encodeURIComponent(photos[0].id)}`);
  const continueFlow = () => index < photos.length - 1 ? selectPhoto(photos[index + 1].id) : toVoice();

  return (
    <AlbumPage title="이 사진에는 어떤 이야기가 있나요?" intro="미리 준비한 질문 중 하나를 골라 답해 보세요. 질문과 답변은 선택 사항이에요." onBack={() => navigate(`/album/story?photo=${encodeURIComponent(photo.id)}`)} topAction={<button type="button" className="album-flow__text-action" onClick={toVoice}>건너뛰기</button>} footer={<AlbumButton onClick={continueFlow}>답변 저장하고 계속하기</AlbumButton>}>
      <AlbumPhotoFocus photo={photo} index={index} total={photos.length} onPrevious={() => selectPhoto(photos[index - 1].id)} onNext={() => selectPhoto(photos[index + 1].id)} />
      <section className="album-stage__section"><h2>기억을 돕는 질문</h2><p className="album-stage__muted">실제 AI 분석 결과가 아닌 공통 예시 질문이에요.</p><div className="album-story__questions">{MEMORY_QUESTIONS.map((question) => <button key={question.id} type="button" className={`album-story__question${chosen === question.id ? ' is-selected' : ''}`} aria-pressed={chosen === question.id} onClick={() => albumDraft.chooseQuestion(photo.id, question.id)}>{question.text}<span aria-hidden="true">{chosen === question.id ? '✓' : ''}</span></button>)}</div></section>
      <label className="album-stage__field">선택한 질문의 답변<textarea maxLength="2000" value={answer} onChange={(event) => albumDraft.setAnswer(photo.id, chosen, event.target.value)} placeholder="떠오르는 이야기를 적어 주세요" /></label>
      <SubtleButton onClick={() => navigate(`/album/voice?photo=${encodeURIComponent(photo.id)}&question=${encodeURIComponent(chosen)}`)}>이 질문에 목소리로 답하기</SubtleButton>
      <p className="album-flow__note">답변은 사진과 질문별로 저장돼요. 이 질문을 목소리로 남기고 싶다면 다음 화면에서 녹음할 수 있어요.</p>
    </AlbumPage>
  );
}
