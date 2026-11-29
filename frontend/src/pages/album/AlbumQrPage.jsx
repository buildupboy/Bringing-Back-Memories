import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useNavigate } from './albumNavigate.js';
import { AlbumButton, AlbumPage, showAlbumToast, useAlbumConfirm } from './AlbumUI.jsx';
import { albumDraft, getSelectedPhotos, useAlbumDraft } from './albumDraft.js';
import { NoAlbumPhotos } from './AlbumStage3UI.jsx';
import { PhotoImage, SubtleButton } from './AlbumStage2UI.jsx';
import { AlbumPhotoQr } from './AlbumQrCode.jsx';
import { formatDuration } from './AlbumVoicePage.jsx';

export default function AlbumQrPage({ preview = false }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const draft = useAlbumDraft();
  const allPhotos = getSelectedPhotos(draft);
  // 앞 단계에서 목소리 QR 을 달기로 고른 사진은 모두 연결 대상이다. (고른 사진이 없으면 전체)
  const photos = draft.voiceQrPhotoIds.length ? allPhotos.filter((item) => draft.voiceQrPhotoIds.includes(item.id)) : allPhotos;
  const titleOf = (photo) => draft.photoInfo[photo?.id]?.title || photo?.name || '사진';
  const ownRecordings = (photoId) => draft.recordings.filter((item) => item.photoId === photoId);

  // 사진마다 고른 녹음. 이미 연결한 게 있으면 그것, 없으면 그 사진에서 가장 최근에 한 녹음.
  const [choices, setChoices] = useState(() => {
    const first = {};
    photos.forEach((photo) => {
      const own = ownRecordings(photo.id);
      first[photo.id] = draft.qrLinks[photo.id] || own[own.length - 1]?.id || '';
    });
    if (params.get('photo') && params.get('recording')) first[params.get('photo')] = params.get('recording');
    return first;
  });
  const [tabs, setTabs] = useState({});
  const [confirmElement, askConfirm] = useAlbumConfirm();
  if (!photos.length) return <NoAlbumPhotos />;

  if (preview) {
    const linked = photos.filter((photo) => draft.recordings.some((item) => item.id === draft.qrLinks[photo.id]));
    return (
      <AlbumPage title="목소리 QR 연결 미리보기" intro="사진마다 연결된 목소리와 QR을 확인해 주세요." onBack={() => navigate('/album/qr')} footer={<AlbumButton onClick={() => navigate('/album/content')}>목소리 연결 확인</AlbumButton>}>
        {linked.length ? linked.map((photo) => {
          const recording = draft.recordings.find((item) => item.id === draft.qrLinks[photo.id]);
          return (
            <div key={photo.id} className="album-stage__card" style={{ display: 'grid', gap: 10 }}>
              <div className="album-story__mini-photo"><PhotoImage photo={photo} /><span>{titleOf(photo)}</span></div>
              <audio controls src={recording.url} className="album-story__audio" aria-label={`${titleOf(photo)}에 연결한 목소리 재생`} />
              <div className="album-story__qr-demo"><AlbumPhotoQr kind="voice" photoId={photo.id} preview /><p>완성된 사진첩의 QR코드를 스캔하면 이 목소리를 들을 수 있어요. ({formatDuration(recording.duration)})</p></div>
              <div className="album-stage__actions">
                <SubtleButton onClick={() => navigate(`/album/qr?photo=${encodeURIComponent(photo.id)}`)}>연결 변경</SubtleButton>
                <SubtleButton onClick={() => askConfirm({ title: '목소리 연결을 해제할까요?', description: '녹음 파일은 그대로 남고, 이 사진과의 연결만 해제돼요.', confirmLabel: '해제하기', danger: true, onConfirm: () => { albumDraft.removeQrLink(photo.id); showAlbumToast('목소리 연결을 해제했어요.'); } })}>연결 해제</SubtleButton>
              </div>
            </div>
          );
        }) : <div className="album-flow__note">현재 연결된 사진과 녹음이 없어요. 연결 화면에서 다시 선택해 주세요.</div>}
        {confirmElement}
      </AlbumPage>
    );
  }

  const ready = photos.filter((photo) => choices[photo.id]);
  const missing = photos.length - ready.length;
  function connectAll() {
    if (!ready.length) return;
    ready.forEach((photo) => albumDraft.setQrLink(photo.id, choices[photo.id]));
    photos.filter((photo) => !choices[photo.id] && draft.qrLinks[photo.id]).forEach((photo) => albumDraft.removeQrLink(photo.id));
    showAlbumToast(`${ready.length}장에 목소리를 연결했어요.`);
    navigate('/album/qr/preview');
  }

  return (
    <AlbumPage title="목소리를 사진에 연결하기" intro="고른 사진마다 연결할 녹음을 정해 주세요. 다른 사진에서 한 녹음도 쓸 수 있어요." onBack={() => navigate(`/album/voice?photo=${encodeURIComponent(photos[0].id)}`)} footer={<AlbumButton disabled={!ready.length} onClick={connectAll}>{ready.length}장 연결하고 미리보기</AlbumButton>}>
      <div className="album-stage__summary"><span>목소리 연결</span><strong>{ready.length} / {photos.length}장 선택</strong></div>
      {photos.map((photo) => {
        const own = ownRecordings(photo.id);
        const others = draft.recordings.filter((item) => item.photoId !== photo.id);
        const chosenIsOther = others.some((item) => item.id === choices[photo.id]);
        const tab = tabs[photo.id] || (chosenIsOther || (!own.length && others.length) ? 'others' : 'own');
        const options = tab === 'own' ? own : others;
        return (
          <section key={photo.id} className="album-stage__card" style={{ display: 'grid', gap: 10 }}>
            <div className="album-story__mini-photo"><PhotoImage photo={photo} /><span>{titleOf(photo)}</span></div>
            <div className="album-story__photo-tabs" role="tablist" aria-label="녹음 종류">
              {[['own', '이 사진의 녹음', own.length], ['others', '다른 사진의 녹음', others.length]].map(([key, label, count]) => (
                <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? 'is-selected' : ''} style={{ flex: 1 }} onClick={() => setTabs((current) => ({ ...current, [photo.id]: key }))}>{label} {count}</button>
              ))}
            </div>
            {options.length ? <div className="album-story__recording-list">
              {options.map((item) => {
                const source = draft.photos.find((candidate) => candidate.id === item.photoId);
                const mine = item.photoId === photo.id;
                return (
                  <label key={item.id} className={`album-story__recording-option${choices[photo.id] === item.id ? ' is-selected' : ''}`}>
                    <input type="radio" name={`qr-recording-${photo.id}`} checked={choices[photo.id] === item.id} onChange={() => setChoices((current) => ({ ...current, [photo.id]: item.id }))} />
                    <span><strong>{mine ? '이 사진에서 한 녹음' : `‘${titleOf(source)}’ 사진에서 한 녹음`}</strong><small>{formatDuration(item.duration)}</small></span>
                    <audio controls src={item.url} className="album-story__audio" aria-label={`${titleOf(source)} 녹음 재생`} />
                  </label>
                );
              })}
            </div> : <div className="album-flow__note">{tab === 'own' ? '이 사진에서 한 녹음이 아직 없어요. 아래 버튼으로 녹음하거나, 다른 사진의 녹음을 가져와 보세요.' : '다른 사진에서 한 녹음이 없어요.'}</div>}
            <div className="album-stage__actions">
              <SubtleButton onClick={() => navigate(`/album/voice?photo=${encodeURIComponent(photo.id)}`, { state: { from: 'qr' } })}>이 사진에 목소리 녹음하기</SubtleButton>
              {choices[photo.id] && <SubtleButton onClick={() => setChoices((current) => ({ ...current, [photo.id]: '' }))}>선택 취소</SubtleButton>}
            </div>
          </section>
        );
      })}
      {missing > 0 && <p className="album-flow__note">녹음을 고르지 않은 사진 {missing}장은 목소리 QR 없이 넘어가요.</p>}
      <p className="album-flow__note">연결한 목소리는 완성된 사진첩의 QR코드로 들을 수 있어요.</p>
      {confirmElement}
    </AlbumPage>
  );
}
