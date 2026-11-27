import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useNavigate } from './albumNavigate.js';
import { transcribeRecording } from '../../api/photo.api.js';
import { AlbumButton, AlbumPage } from './AlbumUI.jsx';
import { albumDraft, useAlbumDraft } from './albumDraft.js';
import { PhotoImage, SubtleButton } from './AlbumStage2UI.jsx';
import { formatDuration } from './AlbumVoicePage.jsx';

export default function AlbumVoiceTextPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const draft = useAlbumDraft();
  const [converting, setConverting] = useState(false);
  const [convertError, setConvertError] = useState('');
  const recording = draft.recordings.find((item) => item.id === params.get('recording'));
  const photo = draft.photos.find((item) => item.id === recording?.photoId);
  if (!recording || !photo || !draft.selectedIds.includes(photo.id)) {
    return <AlbumPage title="녹음을 찾을 수 없어요" onBack={() => navigate('/album/qr')}><SubtleButton onClick={() => navigate('/album/qr')}>목소리 QR 연결로 돌아가기</SubtleButton></AlbumPage>;
  }
  const transcript = draft.transcripts[recording.id] || {};
  async function convert() {
    setConverting(true); setConvertError('');
    try {
      const result = await transcribeRecording(recording.blob);
      if (!result.text) { setConvertError('녹음에서 글을 찾지 못했어요. 직접 적어 주세요.'); return; }
      albumDraft.setTranscript(recording.id, 'text', result.text);
    } catch (error) {
      setConvertError(error.status === 401 ? '로그인 후에 자동 변환을 쓸 수 있어요. 직접 적어도 됩니다.' : error.message || '글로 바꾸지 못했어요.');
    } finally { setConverting(false); }
  }
  return (
    <AlbumPage title="녹음 내용 확인" intro="녹음 내용을 글로도 남기고 싶다면 자동으로 변환하거나 직접 적어 주세요. 이 단계는 선택 사항이라 비워 두고 넘어가도 돼요." onBack={() => navigate(`/album/voice?photo=${encodeURIComponent(photo.id)}`)} footer={<AlbumButton onClick={() => navigate(`/album/qr?photo=${encodeURIComponent(photo.id)}&recording=${encodeURIComponent(recording.id)}`)}>{transcript.text ? "저장하고 계속하기" : "건너뛰고 계속하기"}</AlbumButton>}>
      <div className="album-story__mini-photo"><PhotoImage photo={photo} /><span>{draft.photoInfo[photo.id]?.title || photo.name}</span></div>
      <section className="album-stage__section"><h2>원본 목소리 · {formatDuration(recording.duration)}</h2><audio controls src={recording.url} className="album-story__audio" aria-label="저장된 목소리 재생" /></section>
      <p className="album-flow__note">자동 변환은 틀릴 수 있으니 확인 후 고쳐 주세요. 녹음 원본은 그대로 보관돼요.</p>
      <label className="album-stage__field">녹음 내용<textarea maxLength="3000" value={transcript.text || ''} onChange={(event) => albumDraft.setTranscript(recording.id, 'text', event.target.value)} placeholder="기억나는 내용을 직접 입력해 주세요" /></label>
      <SubtleButton onClick={convert} disabled={converting}>{converting ? '글로 바꾸는 중…' : '녹음을 글로 자동 변환'}</SubtleButton>
      {convertError && <p className="album-stage__error" role="alert">{convertError}</p>}
      <label className="album-story__checkbox"><input type="checkbox" checked={!!transcript.useAsCaption} onChange={(event) => albumDraft.setTranscript(recording.id, 'useAsCaption', event.target.checked)} /><span>이 텍스트를 사진 캡션으로 사용</span></label>
      <p className="album-stage__muted">캡션으로 선택하면 앨범 페이지에 사진 제목 대신 이 텍스트가 표시돼요.</p>
    </AlbumPage>
  );
}
