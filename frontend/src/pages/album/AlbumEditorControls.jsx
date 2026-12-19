import './AlbumDesignPage.css';
import { useCropGestures } from './albumGestures.js';
import { cropStyle } from './AlbumPageCanvas.jsx';

export function PageEditorHistory({ onUndo, onRedo, canUndo, canRedo }) {
  return (
    <div className="album-editor__history">
      <button type="button" onClick={onUndo} disabled={!canUndo}>↶ 되돌리기</button>
      <button type="button" onClick={onRedo} disabled={!canRedo}>다시 실행 ↷</button>
    </div>
  );
}

export function PageEditorNavigator({ label, onPrevious, onNext, hasPrevious, hasNext, edit = false }) {
  return (
    <div className="album-editor__navigator">
      <button type="button" disabled={!hasPrevious} onClick={onPrevious}>{edit ? '← 이전' : '‹ 이전'}</button>
      <strong aria-live="polite">{label}</strong>
      <button type="button" disabled={!hasNext} onClick={onNext}>{edit ? '다음 →' : '다음 ›'}</button>
    </div>
  );
}

// height: 조정 영역의 최대 높이. 칸 비율(aspect)에 맞춰 폭이 정해진다.
export function PageCropStage({ children, crop, aspect, onChange, onCommit, height = '52vh' }) {
  const { ref, handlers } = useCropGestures({ crop, onChange, onCommit });
  return (
    <div className="album-editor__crop-stage" style={{ aspectRatio: aspect, width: `min(100%, calc(${height} * ${aspect}))` }}
      ref={ref} {...handlers} role="img" aria-label="사진이 칸에 보이는 모습. 끌어서 위치를 바꿀 수 있어요.">
      <div className="album-editor__slot-frame"><div className="album-editor__slot-image" style={cropStyle(crop)}>{children}</div></div>
    </div>
  );
}
