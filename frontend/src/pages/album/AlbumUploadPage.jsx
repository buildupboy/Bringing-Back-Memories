import { useRef, useState } from 'react';
import { useNavigate } from './albumNavigate.js';
import { AlbumButton, AlbumPage, showAlbumToast, useAlbumConfirm } from './AlbumUI.jsx';
import { albumDraft, useAlbumDraft } from './albumDraft.js';
import { EmptyPhotos, PhotoGrid, PhotoViewer, SubtleButton } from './AlbumStage2UI.jsx';

export default function AlbumUploadPage() {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const { photos } = useAlbumDraft();
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState([]);
  const [confirmElement, askConfirm] = useAlbumConfirm();

  async function addFiles(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;
    setBusy(true);
    setErrors([]);
    try {
      const result = await albumDraft.addFiles(files);
      setErrors(result.errors);
      if (result.added) showAlbumToast(`${result.added}장을 추가했어요.`);
      setMessage(result.added ? `${result.added}장을 추가했어요.${result.repeated ? ` 같은 파일로 보이는 ${result.repeated}장은 중복 확인에서 정리할 수 있어요.` : ''}` : '추가된 사진이 없어요.');
    } catch {
      setErrors(['사진을 처리하지 못했어요. 다시 선택해 주세요.']);
    } finally {
      setBusy(false);
    }
  }

  function removePhoto(id) {
    const target = photos.find((photo) => photo.id === id);
    askConfirm({
      title: '이 사진을 제거할까요?',
      description: `${target?.name || '사진'}과 연결된 사진 정보·녹음·동영상 연결도 함께 지워져요.`,
      confirmLabel: '제거하기', danger: true,
      onConfirm: () => {
        if (preview?.id === id) setPreview(null);
        albumDraft.removePhoto(id);
        showAlbumToast('사진을 제거했어요.');
      },
    });
  }

  function removeAllPhotos() {
    askConfirm({
      title: `모은 사진 ${photos.length}장을 모두 제거할까요?`,
      description: '사진과 연결된 사진 정보·녹음·동영상 연결도 모두 지워져요. 되돌릴 수 없어요.',
      confirmLabel: '모두 제거하기', danger: true,
      onConfirm: () => {
        setPreview(null);
        albumDraft.removeAllPhotos();
        setMessage('');
        showAlbumToast('모은 사진을 모두 제거했어요.');
      },
    });
  }

  return (
    <AlbumPage title="사진 추가하기" intro="기기에 있는 사진을 여러 장 골라 앨범의 수집 목록에 담아 보세요." onBack={() => navigate('/album/collect')} footer={<AlbumButton disabled={!photos.length || busy} onClick={() => navigate('/album/duplicates')}>중복 사진 확인하기</AlbumButton>}>
      <section className="album-stage__section">
        <div className="album-stage__summary"><span>현재 모은 사진</span><strong>{photos.length}장</strong></div>
        <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" multiple hidden onChange={addFiles} aria-label="사진 파일 선택" />
        <div className="album-stage__actions">
          <SubtleButton disabled={busy} onClick={() => inputRef.current?.click()}>{busy ? '사진을 읽는 중...' : '＋ 사진 추가'}</SubtleButton>
          <SubtleButton onClick={() => navigate('/album/collect')}>다른 방법으로 모으기</SubtleButton>
        </div>
        <p className="album-stage__muted">JPEG, PNG, WebP, GIF, AVIF 파일을 선택할 수 있어요.</p>
        {message && <p className="album-flow__notice" role="status">{message}</p>}
        {errors.map((error, index) => <p key={`${error}-${index}`} className="album-stage__error" role="alert">{error}</p>)}
      </section>
      <section className="album-stage__section">
        <div className="album-order__section-heading"><h2>모은 사진</h2>{photos.length > 0 && <SubtleButton onClick={removeAllPhotos}>전체 제거</SubtleButton>}</div>
        {photos.length ? <PhotoGrid photos={photos} onPreview={setPreview} onRemove={removePhoto} /> : <EmptyPhotos description="사진 추가를 누르면 실제 파일을 선택할 수 있어요." />}
        {!photos.some((photo) => photo.source === 'demo') && <SubtleButton onClick={() => { albumDraft.addDemoPhotos(); setMessage('예시 사진 11장을 추가했어요. 직접 올린 사진과 구분해 표시해요.'); }}>예시 사진 추가</SubtleButton>}
        {photos.some((photo) => photo.source === 'demo') && <p className="album-stage__muted">예시 사진은 직접 올린 사진이 아니에요.</p>}
      </section>
      <PhotoViewer photo={preview} onClose={() => setPreview(null)} />
      {confirmElement}
    </AlbumPage>
  );
}
