import { useState } from 'react';
import { useNavigate } from './albumNavigate.js';
import { AlbumButton, AlbumPage } from './AlbumUI.jsx';
import { albumDraft, getSelectedPhotos, useAlbumDraft } from './albumDraft.js';
import { NoAlbumPhotos } from './AlbumStage3UI.jsx';
import { PhotoImage, SubtleButton } from './AlbumStage2UI.jsx';
import { AlbumPhotoQr } from './AlbumQrCode.jsx';
import { VideoQrIcon, VoiceQrIcon } from './AlbumIcons.jsx';

export default function AlbumContentPage() {
  const navigate = useNavigate();
  const draft = useAlbumDraft();
  const [open, setOpen] = useState(true);
  const [tab, setTab] = useState('voice');
  const selected = getSelectedPhotos(draft);
  if (!selected.length) return <NoAlbumPhotos />;
  const qrCount = selected.filter((photo) => draft.qrLinks[photo.id] && draft.recordings.some((recording) => recording.id === draft.qrLinks[photo.id])).length;
  const videoQrCount = selected.filter((photo) => draft.videoQrStatus[photo.id] === 'linked' && draft.videoQrVideos[photo.id]).length;
  const connected = selected.map((photo) => ({
    photo,
    voice: Boolean(draft.qrLinks[photo.id] && draft.recordings.some((recording) => recording.id === draft.qrLinks[photo.id])),
    video: Boolean(draft.videoQrStatus[photo.id] === 'linked' && draft.videoQrVideos[photo.id]),
  })).filter((item) => item.voice || item.video);
  const hasAny = connected.length > 0;

  return (
    <AlbumPage title="추억을 더 생생하게 남겨볼까요?" intro="목소리 QR과 동영상 QR을 원하는 만큼 각각 추가할 수 있어요." onBack={() => navigate('/album/photos')} footer={<AlbumButton onClick={() => { if (hasAny) albumDraft.finishContent(); else albumDraft.skipContent(); navigate('/album/restore'); }}>{hasAny ? '다음 단계로' : '두 기능 모두 건너뛰기'}</AlbumButton>}>
      <div className="album-story__feature album-stage__card"><span className="album-story__feature-icon" aria-hidden="true"><VoiceQrIcon /></span><div><h2>목소리 QR</h2><p>녹음한 목소리를 사진과 연결해, 완성된 앨범에서 들을 수 있도록 준비해요.</p><strong>{qrCount}장에 연결</strong></div><SubtleButton onClick={() => navigate('/album/voice/select')}>사진 고르기</SubtleButton></div>
      <div className="album-story__feature album-stage__card"><span className="album-story__feature-icon" aria-hidden="true"><VideoQrIcon /></span><div><h2>동영상 QR</h2><p>사진에 동영상을 연결해, 완성된 앨범에서 QR로 재생할 수 있도록 준비해요.</p><strong>{videoQrCount}장에 연결</strong></div><SubtleButton onClick={() => navigate('/album/video-qr')}>사진 고르기</SubtleButton></div>
      {hasAny && <section className="album-stage__section">
        <button type="button" className="album-story__info-title" style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', textAlign: 'left' }} aria-expanded={open} aria-controls="album-connected-qr" onClick={() => setOpen((value) => !value)}>
          <h2 style={{ margin: 0 }}>연결한 QR 보기</h2><span aria-hidden="true">{open ? '접기 ▲' : '펼치기 ▼'}</span>
        </button>
        {open && <div id="album-connected-qr" style={{ display: 'grid', gap: 12 }}>
          <div className="album-story__photo-tabs" role="tablist" aria-label="QR 종류">
            {[['voice', '목소리 QR', connected.filter((item) => item.voice).length], ['video', '동영상 QR', connected.filter((item) => item.video).length]].map(([key, label, count]) => (
              <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? 'is-selected' : ''} style={{ flex: 1 }} onClick={() => setTab(key)}>{label} {count}</button>
            ))}
          </div>
          {connected.filter((item) => item[tab]).length
            ? connected.filter((item) => item[tab]).map(({ photo }) => <div key={`${tab}-${photo.id}`} className="album-stage__card" style={{ display: 'grid', justifyItems: 'center', gap: 10 }}>
              <div className="album-story__mini-photo"><PhotoImage photo={photo} /><span>{draft.photoInfo[photo.id]?.title || photo.name}</span></div>
              <AlbumPhotoQr kind={tab} photoId={photo.id} size={130} />
            </div>)
            : <div className="album-flow__note">{tab === 'voice' ? '목소리' : '동영상'} QR을 연결한 사진이 아직 없어요.</div>}
        </div>}
      </section>}
      <p className="album-flow__note">두 기능은 함께 사용할 수 있고, 모두 건너뛸 수도 있어요.</p>
      {draft.contentComplete && <div className="album-flow__notice" role="status">{draft.contentSkipped ? '이번 콘텐츠 추가를 건너뛰었어요.' : '콘텐츠 선택을 마쳤어요.'} 사진 복원 단계로 계속할 수 있어요.</div>}
    </AlbumPage>
  );
}
