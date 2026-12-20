import { useRef } from 'react';

export default function ClassicKeyring({ photo, photoScale = 1, photoX = 50, photoY = 50, shape = 'rounded', onPhotoPositionChange }) {
  const drag = useRef(null);
  const startDrag = event => {
    if (!photo) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id:event.pointerId, x:event.clientX, y:event.clientY, startX:photoX, startY:photoY, width:event.currentTarget.clientWidth, height:event.currentTarget.clientHeight };
  };
  const moveDrag = event => {
    if (drag.current?.id !== event.pointerId) return;
    const current = drag.current;
    const clamp = value => Math.max(0, Math.min(100, value));
    onPhotoPositionChange?.({ x:clamp(current.startX - ((event.clientX - current.x) / current.width) * 100), y:clamp(current.startY - ((event.clientY - current.y) / current.height) * 100) });
  };
  const stopDrag = event => { if (drag.current?.id === event.pointerId) drag.current = null; };
  return <div className="classic-keyring-mockup" role="group" aria-label={photo ? '선택한 사진을 넣은 투명 아크릴 키링 미리보기' : '투명 아크릴 키링 모양 미리보기'}>
    <div className={`classic-keyring classic-keyring--${shape}${photo ? ' classic-keyring--photo' : ''}`}>
      {photo && <span className={`classic-keyring__photo-window classic-keyring__photo-window--${shape}`} onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={stopDrag} onPointerCancel={stopDrag}><img className="classic-keyring__photo" src={photo} alt="" draggable="false" style={{ objectPosition: `${photoX}% ${photoY}%`, transform: `scale(${photoScale})` }} /><span className="classic-keyring__photo-gloss" aria-hidden="true" /></span>}
      {!photo && <><span className="classic-keyring__envelope" aria-hidden="true">✉</span><span className="classic-keyring__logo">RE</span></>}
    </div>
  </div>;
}
