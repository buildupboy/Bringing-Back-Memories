import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlbumButton, AlbumPage, showAlbumToast, useAlbumConfirm } from './AlbumUI.jsx';
import { albumDraft, getSelectedPhotos, useAlbumDraft } from './albumDraft.js';
import { NoAlbumPhotos } from './AlbumStage3UI.jsx';
import { PhotoGrid, PhotoImage, PhotoViewer, SubtleButton } from './AlbumStage2UI.jsx';
import { formatDuration } from './AlbumVoicePage.jsx';

export default function AlbumQrPage({ preview = false }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const draft = useAlbumDraft();
  const photos = getSelectedPhotos(draft);
  const [photoId, setPhotoId] = useState(() => params.get('photo') || photos[0]?.id || '');
  const [recordingId, setRecordingId] = useState(() => params.get('recording') || draft.qrLinks[params.get('photo') || photos[0]?.id] || draft.recordings[0]?.id || '');
  const [viewPhoto, setViewPhoto] = useState(null);
  const [confirmElement, askConfirm] = useAlbumConfirm();
  if (!photos.length) return <NoAlbumPhotos />;

  if (preview) {
    const photo = photos.find((item) => item.id === params.get('photo'));
    const recording = draft.recordings.find((item) => item.id === draft.qrLinks[photo?.id]);
    return (
      <AlbumPage title="목소리 QR 연결 미리보기" intro="사진과 목소리의 연결 상태를 확인해 주세요." onBack={() => navigate('/album/qr')} footer={<AlbumButton onClick={() => navigate('/album/content')}>데모 연결 확인 완료</AlbumButton>}>
        {photo && recording ? <><div className="album-story__mini-photo"><PhotoImage photo={photo} /><span>{draft.photoInfo[photo.id]?.title || photo.name}</span></div><div className="album-stage__card"><h2>연결된 목소리</h2><audio controls src={recording.url} className="album-story__audio" aria-label="QR에 연결할 목소리 재생" /><p>{formatDuration(recording.duration)} · 현재 브라우저에서만 재생 가능</p></div><div className="album-story__qr-demo"><span aria-hidden="true">♫</span><strong>목소리 QR 배치 미리보기</strong><p>공개 재생 주소가 없어 스캔 가능한 QR 코드는 생성하지 않았어요. 실제 인쇄용 QR은 서버에 음성이 저장된 뒤 만들 수 있습니다.</p></div><div className="album-stage__actions"><SubtleButton onClick={() => navigate(`/album/qr?photo=${encodeURIComponent(photo.id)}`)}>연결 변경</SubtleButton><SubtleButton onClick={() => { albumDraft.removeQrLink(photo.id); navigate('/album/content'); }}>연결 해제</SubtleButton></div></> : <div className="album-flow__note">현재 연결된 사진과 녹음이 없어요. 연결 화면에서 다시 선택해 주세요.</div>}
      </AlbumPage>
    );
  }

  const photo = photos.find((item) => item.id === photoId) || photos[0];
  const recording = draft.recordings.find((item) => item.id === recordingId);
  function choosePhoto(id) { setPhotoId(id); setRecordingId(draft.qrLinks[id] || draft.recordings[0]?.id || ''); }
  function connect() { if (!photo || !recording) return; albumDraft.setQrLink(photo.id, recording.id); showAlbumToast('목소리를 사진에 연결했어요.'); navigate(`/album/qr/preview?photo=${encodeURIComponent(photo.id)}`); }

  return (
    <AlbumPage title="목소리를 사진에 연결하기" intro="앨범에 담을 사진 한 장과 저장된 녹음을 선택해 주세요." onBack={() => navigate(`/album/questions?photo=${encodeURIComponent(photo.id)}`)} footer={<AlbumButton disabled={!photo || !recording} onClick={connect}>목소리 연결 미리보기</AlbumButton>}>
      <section className="album-stage__section"><h2>연결할 사진</h2><PhotoGrid photos={photos} selectedIds={[photo.id]} onToggle={choosePhoto} onPreview={setViewPhoto} /></section>
      <section className="album-stage__section"><h2>녹음된 목소리</h2>{draft.recordings.length ? <div className="album-story__recording-list">{draft.recordings.map((item) => { const sourcePhoto = draft.photos.find((candidate) => candidate.id === item.photoId); return <label key={item.id} className={`album-story__recording-option${recordingId === item.id ? ' is-selected' : ''}`}><input type="radio" name="qr-recording" checked={recordingId === item.id} onChange={() => setRecordingId(item.id)} /><span><strong>{draft.photoInfo[sourcePhoto?.id]?.title || sourcePhoto?.name || '녹음'}</strong><small>{formatDuration(item.duration)}</small></span><audio controls src={item.url} className="album-story__audio" aria-label={`${sourcePhoto?.name || '녹음'} 재생`} /></label>; })}</div> : <div className="album-flow__note">저장된 녹음이 없어요. 먼저 목소리를 남겨 주세요.</div>}<SubtleButton onClick={() => navigate(`/album/voice?photo=${encodeURIComponent(photo.id)}`)}>이 사진에 목소리 녹음하기</SubtleButton></section>
      {draft.qrLinks[photo.id] && <SubtleButton onClick={() => askConfirm({ title: '목소리 연결을 해제할까요?', description: '녹음 파일은 그대로 남고, 이 사진과의 연결만 해제돼요.', confirmLabel: '해제하기', danger: true, onConfirm: () => { albumDraft.removeQrLink(photo.id); showAlbumToast('목소리 연결을 해제했어요.'); } })}>이 사진의 기존 연결 해제</SubtleButton>}
      <p className="album-flow__note">지금은 사진과 음성의 연결 정보만 브라우저에 저장해요. 스캔 가능한 실제 QR은 생성되지 않습니다.</p>
      <PhotoViewer photo={viewPhoto} onClose={() => setViewPhoto(null)} />
      {confirmElement}
    </AlbumPage>
  );
}
