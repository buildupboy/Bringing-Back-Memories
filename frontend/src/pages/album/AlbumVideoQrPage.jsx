import { useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useNavigate } from './albumNavigate.js';
import { AlbumButton, AlbumPage, showAlbumToast, useAlbumConfirm } from './AlbumUI.jsx';
import { albumDraft, getSelectedPhotos, useAlbumDraft } from './albumDraft.js';
import { NoAlbumPhotos } from './AlbumStage3UI.jsx';
import { AlbumPhotoQr } from './AlbumQrCode.jsx';
import { PhotoGrid, PhotoImage, PhotoViewer, SubtleButton } from './AlbumStage2UI.jsx';

const VIDEO_TYPES = new Set(['video/mp4', 'video/webm', 'video/ogg']);

export default function AlbumVideoQrPage({ step = 'select' }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const inputRef = useRef(null);
  const draft = useAlbumDraft();
  const photos = getSelectedPhotos(draft);
  const chosen = photos.filter((photo) => draft.videoQrPhotoIds.includes(photo.id));
  const current = chosen.find((photo) => photo.id === params.get('photo')) || chosen[0];
  const [previewPhoto, setPreviewPhoto] = useState(null);
  const [error, setError] = useState('');
  const [videoError, setVideoError] = useState(false);
  const [confirmElement, askConfirm] = useAlbumConfirm();
  if (!photos.length) return <NoAlbumPhotos />;

  if (step === 'select') {
    return (
      <AlbumPage title="동영상 QR 연결하기" intro="사진에 특별한 순간을 담은 동영상을 연결해 보세요. 완성된 사진첩의 QR코드를 스캔하면 동영상을 볼 수 있어요." onBack={() => navigate('/album/content')} footer={<AlbumButton disabled={!chosen.length} onClick={() => navigate(`/album/video-qr/video?photo=${encodeURIComponent(chosen[0].id)}`)}>선택한 {chosen.length}장 · 동영상 선택</AlbumButton>}>
        <div className="album-stage__summary"><span>동영상 QR 연결 사진</span><strong>{chosen.length}장 선택</strong></div>
        <div className="album-stage__actions"><SubtleButton disabled={chosen.length === photos.length} onClick={() => albumDraft.setVideoQrPhotoIds(photos.map((photo) => photo.id))}>전체 선택</SubtleButton><SubtleButton disabled={!chosen.length} onClick={() => albumDraft.setVideoQrPhotoIds([])}>전체 해제</SubtleButton></div>
        <PhotoGrid photos={photos} selectedIds={chosen.map((photo) => photo.id)} onToggle={(id) => albumDraft.setVideoQrPhotoIds(draft.videoQrPhotoIds.includes(id) ? draft.videoQrPhotoIds.filter((item) => item !== id) : [...draft.videoQrPhotoIds, id])} onPreview={setPreviewPhoto} />
        <p className="album-flow__note">사진을 고른 뒤 각 사진에 재생할 동영상을 등록할 수 있어요. 완성된 사진첩의 QR코드를 스캔하면 동영상을 볼 수 있어요.</p>
        
        <PhotoViewer photo={previewPhoto} onClose={() => setPreviewPhoto(null)} />
      </AlbumPage>
    );
  }

  if (step === 'preview') {
    const connected = chosen.filter((photo) => draft.videoQrVideos[photo.id]);
    return (
      <AlbumPage title="동영상 QR 연결 미리보기" intro="사진마다 연결한 동영상을 확인해 주세요." onBack={() => navigate('/album/video-qr/video')} footer={<AlbumButton disabled={!connected.length} onClick={() => navigate('/album/content')}>다음으로</AlbumButton>}>
        <div className="album-flow__note">완성된 사진첩의 QR코드를 스캔하면 연결한 동영상을 볼 수 있어요.</div>
        <SubtleButton onClick={() => navigate('/album/video-qr')}>다른 사진에도 연결하기</SubtleButton>
        {chosen.map((photo) => <div key={photo.id} className="album-story__ar-preview album-stage__card"><div className="album-story__mini-photo"><PhotoImage photo={photo} /><span>{draft.photoInfo[photo.id]?.title || photo.name}</span></div>{draft.videoQrVideos[photo.id] ? <><video controls playsInline src={draft.videoQrVideos[photo.id].url} className="album-story__video" aria-label={`${photo.name}에 연결한 동영상`} /><div className="album-story__qr-demo"><AlbumPhotoQr kind="video" photoId={photo.id} size={120} preview /><p>완성된 사진첩의 QR코드를 스캔하면 동영상이 재생돼요.</p></div></> : <p>아직 연결한 영상이 없어요.</p>}<div className="album-stage__actions"><SubtleButton onClick={() => navigate(`/album/video-qr/video?photo=${encodeURIComponent(photo.id)}`)}>동영상 {draft.videoQrVideos[photo.id] ? '변경' : '추가'}</SubtleButton><SubtleButton onClick={() => askConfirm({ title: '동영상 연결을 해제할까요?', description: '선택한 동영상 파일과 이 사진의 연결이 삭제돼요.', confirmLabel: '해제하기', danger: true, onConfirm: () => { albumDraft.unlinkVideoQr(photo.id); showAlbumToast('동영상 연결을 해제했어요.'); } })}>연결 해제</SubtleButton></div></div>)}
      {confirmElement}
      </AlbumPage>
    );
  }

  if (!current) return <AlbumPage title="영상을 연결할 사진이 없어요" onBack={() => navigate('/album/video-qr')}><SubtleButton onClick={() => navigate('/album/video-qr')}>사진 다시 선택하기</SubtleButton></AlbumPage>;
  const video = draft.videoQrVideos[current.id];

  function selectVideo(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!VIDEO_TYPES.has(file.type)) { setError('MP4, WebM, Ogg 동영상만 선택할 수 있어요.'); return; }
    if (!file.size) { setError('내용이 없는 영상은 추가할 수 없어요.'); return; }
    const canPlay = document.createElement('video').canPlayType(file.type);
    if (!canPlay) { setError('재생할 수 없는 영상 형식이에요. 다른 파일을 선택해 주세요.'); return; }
    try { albumDraft.setVideoQrVideo(current.id, file); setError(''); setVideoError(false); }
    catch { setError('영상을 읽지 못했어요. 다른 파일을 선택해 주세요.'); }
  }

  return (
    <AlbumPage title="동영상 QR 연결하기" intro="선택한 사진에 QR로 재생할 동영상을 선택해 주세요." onBack={() => navigate('/album/video-qr')} footer={<AlbumButton disabled={!chosen.some((photo) => draft.videoQrVideos[photo.id])} onClick={() => { albumDraft.confirmVideoQr(); showAlbumToast('동영상을 연결했어요.'); navigate('/album/video-qr/preview'); }}>이 사진에 동영상 연결하기</AlbumButton>}>
      <div className="album-story__photo-tabs" aria-label="영상 등록 사진 선택">{chosen.map((photo) => <button key={photo.id} type="button" className={current.id === photo.id ? 'is-selected' : ''} onClick={() => { setParams({ photo: photo.id }); setError(''); setVideoError(false); }}>{draft.photoInfo[photo.id]?.title || photo.name}</button>)}</div>
      <div className="album-story__mini-photo"><PhotoImage photo={current} /><span>{draft.photoInfo[current.id]?.title || current.name}</span></div>
      <input ref={inputRef} type="file" accept="video/mp4,video/webm,video/ogg" hidden onChange={selectVideo} aria-label="동영상 QR에 연결할 영상 선택" />
      <div className="album-stage__actions"><SubtleButton onClick={() => inputRef.current?.click()}>{video ? '동영상 변경' : '동영상 선택하기'}</SubtleButton>{video && <SubtleButton onClick={() => askConfirm({ title: '선택한 동영상을 지울까요?', confirmLabel: '지우기', danger: true, onConfirm: () => { albumDraft.removeVideoQrVideo(current.id); setVideoError(false); showAlbumToast('동영상을 지웠어요.'); } })}>연결 해제</SubtleButton>}</div>
      {error && <p className="album-stage__error" role="alert">{error}</p>}
      {video ? <section className="album-stage__section"><h2>동영상 미리보기</h2><video controls playsInline src={video.url} className="album-story__video" aria-label="선택한 동영상 미리보기" onError={() => setVideoError(true)} />{videoError && <p className="album-stage__error">영상 재생에 실패했어요. 다른 파일로 바꿔 주세요.</p>}<p className="album-stage__muted">{video.name}</p></section> : <div className="album-flow__note">이 사진에 아직 동영상이 없어요.</div>}
      <div className="album-stage__card"><h2>동영상 QR 안내</h2><p>완성된 사진첩의 QR코드를 스캔하면 연결한 동영상을 볼 수 있어요. 목소리 QR과는 별개로 함께 연결할 수 있습니다.</p></div>
      <p className="album-stage__muted">영상 파일은 이 기기에 보관돼요.</p>
      {confirmElement}
    </AlbumPage>
  );
}
