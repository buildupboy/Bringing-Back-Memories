import { useState } from 'react';
import { useAlbumDraft } from '../album/albumDraft.js';
import { albumQrChoices, createLetterQr, isLocalQrUrl } from './letterQr.js';

export default function LetterQrPicker({ onAdd }) {
  const album = useAlbumDraft();
  const choices = albumQrChoices(album);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function add(choice) {
    setBusy(true); setError('');
    try { onAdd(await createLetterQr(choice, window.location.origin), choice.title); }
    catch (e) { setError(e.message || 'QR을 만들지 못했어요. 다시 시도해 주세요.'); }
    finally { setBusy(false); }
  }
  return <details className="letter-collection__details"><summary>사진첩의 목소리·동영상 QR 더하기</summary>
    <p>이 기기의 사진첩에서 연결하고 서버에 저장한 목소리와 동영상을 선택해요. QR 주소를 아는 사람은 로그인 없이 재생할 수 있어요.</p>
    {isLocalQrUrl(window.location.origin) && <p role="status">현재 주소는 이 기기에서만 열려요. 실제 서비스 주소에서 다시 추가해야 다른 기기로 스캔하고 인쇄할 수 있어요.</p>}
    {!album.ready ? <p role="status">사진첩을 불러오고 있어요…</p> : choices.length ? choices.map(choice => <button key={`${choice.kind}-${choice.mediaId}`} type="button" className="memory__secondary" disabled={busy} onClick={() => add(choice)}>{choice.title} 추가</button>) : <p>가져올 QR이 없어요. 사진첩에서 사진에 목소리나 동영상을 연결하고 서버에 저장한 뒤 다시 열어 주세요.</p>}
    <p>사진첩에서 원본 미디어를 삭제하거나 공유 서비스가 중단되면 이 QR도 열리지 않을 수 있어요.</p>
    {error && <p role="alert" className="memory__error">{error}</p>}
  </details>;
}
