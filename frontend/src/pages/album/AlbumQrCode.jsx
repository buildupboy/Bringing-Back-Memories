// 사진첩 목소리·동영상 QR 그림과, QR 을 찍었을 때 열리는 화면. (레시피의 QrPlayPage 방식과 같다)
// QR 은 서버에 올라간 파일(photo_media)의 id 를 가리킨다. 그래서 파일이 서버에 올라간 뒤(serverId 가 생긴 뒤)에만 만들어진다.
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { useParams } from 'react-router-dom';
import { fetchPlayMedia } from '../../api/photo.api.js';
import { syncAlbum } from './albumSync.js';
import { useAlbumDraft } from './albumDraft.js';
import './AlbumFlow.css';

// 이 QR 을 찍으면 열릴 주소. 로그인 없이 열린다.
export const albumQrUrl = (mediaId) => `${window.location.origin}/qr/${mediaId}`;

// mediaId 가 없으면(아직 서버에 올리기 전) 올리기를 시도하고, 안 되는 이유를 알려 준다.
export function AlbumQrImage({ mediaId, kind, size = 150, preview = false }) {
  const [src, setSrc] = useState('');
  const [problem, setProblem] = useState('');
  const [tries, setTries] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const value = preview ? 'RE photo album QR preview' : mediaId ? albumQrUrl(mediaId) : '';
  useEffect(() => {
    if (!value) return undefined;
    let alive = true;
    QRCode.toDataURL(value, { margin: 1, width: size * 2, color: { dark: '#3b2f27', light: '#ffffff' } })
      .then((url) => alive && setSrc(url))
      .catch(() => {});
    return () => { alive = false; };
  }, [value, size]);
  useEffect(() => {
    if (mediaId) return undefined;
    let alive = true;
    setSyncing(true); setProblem('');
    syncAlbum().then((result) => {
      if (!alive) return;
      if (result?.skipped === 'login') setProblem('로그인하면 QR이 만들어져요. 로그인 후 다시 열어 주세요.');
      else if (result?.failed?.length) setProblem('서버에 저장하지 못했어요. 잠시 후 다시 시도해 주세요.');
      else setProblem('이 사진은 서버에 저장할 수 없어요. (체험용 예시 사진이거나 아직 저장 전이에요)');
    }).finally(() => alive && setSyncing(false));
    return () => { alive = false; };
  }, [mediaId, tries]);
  const box = { width: size, height: size, borderRadius: 10, overflow: 'hidden', background: '#fff', boxShadow: '0 0 0 1px var(--border)' };
  if (preview) {
    return <div className="album-qr-preview" style={box}>
      {src && <img src={src} alt="" />}
      <span>미리보기</span>
    </div>;
  }
  if (!mediaId) {
    return (
      <div style={{ ...box, height: 'auto', minHeight: size, display: 'grid', placeItems: 'center', gap: 8, padding: 12, textAlign: 'center', fontSize: 13 }} role="status">
        <span>{syncing ? '서버에 저장하는 중이에요. 잠시 후 QR이 나타나요.' : problem}</span>
        {!syncing && <button type="button" className="album-flow__text-action" onClick={() => setTries((n) => n + 1)}>다시 시도</button>}
      </div>
    );
  }
  return <div style={box}>{src && <img src={src} alt={kind === 'voice' ? '목소리 QR 코드' : '동영상 QR 코드'} style={{ width: '100%', height: '100%', display: 'block' }} />}</div>;
}

// 사진 하나에 연결된 목소리/동영상의 서버 id. (아직 올리기 전이면 undefined)
export function useQrMediaId(kind, photoId) {
  const draft = useAlbumDraft();
  if (kind === 'video') return draft.videoQrVideos[photoId]?.serverId;
  return draft.recordings.find((item) => item.id === draft.qrLinks[photoId])?.serverId;
}

export function AlbumPhotoQr({ kind, photoId, size, preview }) {
  return <AlbumQrImage kind={kind} mediaId={useQrMediaId(kind, photoId)} size={size} preview={preview} />;
}

// QR 을 찍었을 때 보이는 화면 (로그인 필요 없음)
export default function AlbumQrPlayPage() {
  const { mediaId } = useParams();
  const [state, setState] = useState({ loading: true, media: null });
  useEffect(() => {
    let alive = true;
    fetchPlayMedia(mediaId).then((media) => alive && setState({ loading: false, media })).catch(() => alive && setState({ loading: false, media: null }));
    return () => { alive = false; };
  }, [mediaId]);
  const { loading, media } = state;

  return (
    <section className="album-flow">
      <header className="album-flow__header" style={{ gridTemplateColumns: '1fr' }}><span className="album-flow__brand">RE · 사진첩</span></header>
      <div className="album-flow__body">
        {loading ? <div role="status" className="album-flow__loading">불러오고 있어요.</div>
          : !media?.url ? <div className="album-flow__heading"><h1>열 수 없어요</h1><p>연결된 목소리나 동영상을 찾을 수 없어요. 지워졌을 수 있어요.</p></div>
            : <>
              <div className="album-flow__heading"><h1>{media.title || (media.kind === 'voice' ? '목소리' : '동영상')}</h1><p>{media.kind === 'voice' ? '남겨 둔 목소리를 들어 보세요.' : '남겨 둔 동영상을 보세요.'}</p></div>
              {media.kind === 'voice'
                ? <audio controls src={media.url} style={{ width: '100%' }} aria-label="목소리 재생" />
                : <video controls playsInline src={media.url} style={{ width: '100%', borderRadius: 12 }} aria-label="동영상 재생" />}
            </>}
      </div>
    </section>
  );
}
