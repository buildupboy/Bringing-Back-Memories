import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlbumButton, AlbumPage } from './AlbumUI.jsx';
import { albumDraft, useAlbumDraft } from './albumDraft.js';
import { PhotoImage, SubtleButton } from './AlbumStage2UI.jsx';
import { formatDuration } from './AlbumVoicePage.jsx';

export default function AlbumVoiceTextPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const draft = useAlbumDraft();
  const recording = draft.recordings.find((item) => item.id === params.get('recording'));
  const photo = draft.photos.find((item) => item.id === recording?.photoId);
  if (!recording || !photo || !draft.selectedIds.includes(photo.id)) {
    return <AlbumPage title="녹음을 찾을 수 없어요" onBack={() => navigate('/album/qr')}><SubtleButton onClick={() => navigate('/album/qr')}>목소리 QR 연결로 돌아가기</SubtleButton></AlbumPage>;
  }
  const transcript = draft.transcripts[recording.id] || {};
  return (
    <AlbumPage title="녹음 내용 확인" intro="자동 음성 인식은 아직 연결되지 않았어요. 내용을 직접 적거나 예시 문장을 수정해 주세요." onBack={() => navigate(`/album/voice?photo=${encodeURIComponent(photo.id)}`)} footer={<AlbumButton onClick={() => navigate(`/album/qr?photo=${encodeURIComponent(photo.id)}&recording=${encodeURIComponent(recording.id)}`)}>텍스트 저장하고 계속하기</AlbumButton>}>
      <div className="album-story__mini-photo"><PhotoImage photo={photo} /><span>{draft.photoInfo[photo.id]?.title || photo.name}</span></div>
      <section className="album-stage__section"><h2>원본 목소리 · {formatDuration(recording.duration)}</h2><audio controls src={recording.url} className="album-story__audio" aria-label="저장된 목소리 재생" /></section>
      <p className="album-flow__note">이 화면의 텍스트는 실제 STT 결과가 아니에요. 녹음 원본과 별도로 저장됩니다.</p>
      <label className="album-stage__field">녹음 내용<textarea maxLength="3000" value={transcript.text || ''} onChange={(event) => albumDraft.setTranscript(recording.id, 'text', event.target.value)} placeholder="기억나는 내용을 직접 입력해 주세요" /></label>
      <SubtleButton onClick={() => albumDraft.setTranscript(recording.id, 'text', '그날 우리 가족이 함께 웃었던 순간이 가장 기억에 남아요.')}>체험용 예시 문장 불러오기</SubtleButton>
      <label className="album-story__checkbox"><input type="checkbox" checked={!!transcript.useAsCaption} onChange={(event) => albumDraft.setTranscript(recording.id, 'useAsCaption', event.target.checked)} /><span>이 텍스트를 사진 캡션으로 사용</span></label>
      <p className="album-stage__muted">캡션 설정은 이후 앨범 편집 단계에서 반영할 예정이에요.</p>
    </AlbumPage>
  );
}
