import { useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlbumButton, AlbumPage } from './AlbumUI.jsx';
import { albumDraft, getSelectedPhotos, useAlbumDraft } from './albumDraft.js';
import { NoAlbumPhotos } from './AlbumStage3UI.jsx';
import { PhotoGrid, PhotoImage, PhotoViewer, SubtleButton } from './AlbumStage2UI.jsx';

const VIDEO_TYPES = new Set(['video/mp4', 'video/webm', 'video/ogg']);

export default function AlbumArPage({ step = 'select' }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const inputRef = useRef(null);
  const draft = useAlbumDraft();
  const photos = getSelectedPhotos(draft);
  const chosen = photos.filter((photo) => draft.arPhotoIds.includes(photo.id));
  const current = chosen.find((photo) => photo.id === params.get('photo')) || chosen[0];
  const [previewPhoto, setPreviewPhoto] = useState(null);
  const [error, setError] = useState('');
  const [videoError, setVideoError] = useState(false);
  if (!photos.length) return <NoAlbumPhotos />;

  if (step === 'select') {
    return (
      <AlbumPage title="움직임을 담을 사진 고르기" intro="앨범에 담기로 선택한 사진 중 AR을 준비할 사진을 골라 주세요." onBack={() => navigate('/album/content')} footer={<AlbumButton disabled={!chosen.length} onClick={() => navigate(`/album/ar/video?photo=${encodeURIComponent(chosen[0].id)}`)}>선택한 {chosen.length}장 · 영상 등록</AlbumButton>}>
        <div className="album-stage__summary"><span>AR 적용 사진</span><strong>{chosen.length}장 선택</strong></div>
        <PhotoGrid photos={photos} selectedIds={chosen.map((photo) => photo.id)} onToggle={(id) => albumDraft.setArPhotoIds(draft.arPhotoIds.includes(id) ? draft.arPhotoIds.filter((item) => item !== id) : [...draft.arPhotoIds, id])} onPreview={setPreviewPhoto} />
        <p className="album-flow__note">이 선택은 실제 카메라 인식이나 AR 합성을 시작하지 않아요. 영상 등록 뒤 연결 상태를 미리 확인할 수 있어요.</p>
        <PhotoViewer photo={previewPhoto} onClose={() => setPreviewPhoto(null)} />
      </AlbumPage>
    );
  }

  if (step === 'preview') {
    const connected = chosen.filter((photo) => draft.arVideos[photo.id]);
    return (
      <AlbumPage title="AR 연결 미리보기" intro="등록한 사진과 영상을 확인해 주세요. 실제 AR 처리는 아직 지원하지 않아요." onBack={() => navigate('/album/ar/video')} footer={<AlbumButton disabled={!connected.length} onClick={() => { albumDraft.confirmArDemo(); navigate('/album/content'); }}>데모 연결 저장</AlbumButton>}>
        <div className="album-flow__note">실제 구현 단계: 인물 배경 제거 → 인쇄 사진 인식 → 카메라 화면 위 투명 영상 합성. 현재 화면은 사진과 원본 영상의 연결 정보만 보여줘요.</div>
        {chosen.map((photo) => <div key={photo.id} className="album-story__ar-preview album-stage__card"><div className="album-story__mini-photo"><PhotoImage photo={photo} /><span>{draft.photoInfo[photo.id]?.title || photo.name}</span></div>{draft.arVideos[photo.id] ? <><video controls playsInline src={draft.arVideos[photo.id].url} className="album-story__video" aria-label={`${photo.name}에 연결한 원본 영상`} /><p>원본 영상 등록됨 · 배경 제거 및 AR 합성 미구현</p></> : <p>아직 연결한 영상이 없어요.</p>}<div className="album-stage__actions"><SubtleButton onClick={() => navigate(`/album/ar/video?photo=${encodeURIComponent(photo.id)}`)}>영상 {draft.arVideos[photo.id] ? '변경' : '추가'}</SubtleButton><SubtleButton onClick={() => albumDraft.unlinkAr(photo.id)}>AR 연결 삭제</SubtleButton></div></div>)}
      </AlbumPage>
    );
  }

  if (!current) return <AlbumPage title="영상을 연결할 사진이 없어요" onBack={() => navigate('/album/ar')}><SubtleButton onClick={() => navigate('/album/ar')}>사진 다시 선택하기</SubtleButton></AlbumPage>;
  const video = draft.arVideos[current.id];

  function selectVideo(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!VIDEO_TYPES.has(file.type)) { setError('MP4, WebM, Ogg 동영상만 선택할 수 있어요.'); return; }
    if (!file.size) { setError('내용이 없는 영상은 추가할 수 없어요.'); return; }
    const canPlay = document.createElement('video').canPlayType(file.type);
    if (!canPlay) { setError('이 브라우저에서 재생할 수 없는 영상 형식이에요.'); return; }
    try { albumDraft.setArVideo(current.id, file); setError(''); setVideoError(false); }
    catch { setError('영상을 읽지 못했어요. 다른 파일을 선택해 주세요.'); }
  }

  return (
    <AlbumPage title="AR 영상 등록" intro="움직임을 연결할 사진에 실제 인물 영상을 추가해 주세요." onBack={() => navigate('/album/ar')} footer={<AlbumButton disabled={!chosen.some((photo) => draft.arVideos[photo.id])} onClick={() => navigate('/album/ar/preview')}>AR 연결 상태 확인</AlbumButton>}>
      <div className="album-story__photo-tabs" aria-label="영상 등록 사진 선택">{chosen.map((photo) => <button key={photo.id} type="button" className={current.id === photo.id ? 'is-selected' : ''} onClick={() => { setParams({ photo: photo.id }); setError(''); setVideoError(false); }}>{draft.photoInfo[photo.id]?.title || photo.name}</button>)}</div>
      <div className="album-story__mini-photo"><PhotoImage photo={current} /><span>{draft.photoInfo[current.id]?.title || current.name}</span></div>
      <input ref={inputRef} type="file" accept="video/mp4,video/webm,video/ogg" hidden onChange={selectVideo} aria-label="AR 원본 영상 선택" />
      <div className="album-stage__actions"><SubtleButton onClick={() => inputRef.current?.click()}>{video ? '영상 변경' : '＋ 영상 추가'}</SubtleButton>{video && <SubtleButton onClick={() => { albumDraft.removeArVideo(current.id); setVideoError(false); }}>영상 제거</SubtleButton>}</div>
      {error && <p className="album-stage__error" role="alert">{error}</p>}
      {video ? <section className="album-stage__section"><h2>등록한 원본 영상</h2><video controls playsInline src={video.url} className="album-story__video" aria-label="등록한 원본 영상 미리보기" onError={() => setVideoError(true)} />{videoError && <p className="album-stage__error">영상 재생에 실패했어요. 다른 파일로 바꿔 주세요.</p>}<p className="album-stage__muted">{video.name}</p></section> : <div className="album-flow__note">이 사진에 아직 영상이 없어요.</div>}
      <div className="album-stage__card"><h2>AR 처리 안내</h2><p>추후 인물의 배경을 제거하고, 인쇄된 사진을 카메라로 인식해 영상 속 인물을 사진 위에 겹쳐 보여줄 예정이에요. 지금은 원본 영상 업로드와 연결 상태 확인만 가능합니다.</p></div>
      <p className="album-stage__muted">영상 파일은 현재 브라우저 세션에서만 유지되며 서버에 업로드되지 않아요.</p>
    </AlbumPage>
  );
}
