import { useRef, useState } from 'react';
import { SpreadView } from './BookSpread.jsx';
import { getBookReadingPosition, turnBookPage } from './bookReading.js';
import { useRecipe } from './RecipeContext.jsx';

export function useBookReading(spreadCount, initialPage) {
  const { bookViewMode: mode, setBookViewMode: setMode } = useRecipe();
  const [cursor, setCursor] = useState(initialPage);
  const position = getBookReadingPosition(cursor, spreadCount, mode);
  const turn = (direction) => setCursor((current) => {
    const next = turnBookPage(getBookReadingPosition(current, spreadCount, mode), direction, mode);
    return getBookReadingPosition(next, spreadCount, mode).page;
  });
  return { ...position, mode, setMode, setCursor, turn };
}

export function BookViewMode({ mode, onChange }) {
  return (
    <div className="r-book-view-mode" role="group" aria-label="쪽 보기 방식">
      {[['single', '한 페이지씩 보기'], ['spread', '두 페이지씩 보기']].map(([value, label]) => (
        <button key={value} type="button" className={`r-chip${mode === value ? ' is-on' : ''}`} aria-pressed={mode === value} onClick={() => onChange(value)}>{label}</button>
      ))}
    </div>
  );
}

export function BookReadingCanvas({ spread, data, book, qrs, watermark, side, onTurn, onPhotoSwap, showPaper }) {
  const down = useRef(null);
  const cover = spread.template === 'cover';
  return (
    <div className={showPaper ? 'album-editor__book' : 'r-book-canvas'}>
      <div
        className={cover ? 'r-book-cover-frame' : side ? 'r-book-single-frame' : 'r-book-spread-frame'}
        style={{ touchAction: 'pan-y' }}
        tabIndex={0}
        role="group"
        aria-label="책 페이지"
        onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
          event.preventDefault();
          onTurn(event.key === 'ArrowLeft' ? -1 : 1);
        }}
        onPointerDown={(event) => {
          down.current = event.target.closest('[data-recipe-swap-source]') ? null : { x: event.clientX, y: event.clientY };
        }}
        onPointerCancel={() => { down.current = null; }}
        onPointerUp={(event) => {
          if (!down.current) return;
          const dx = event.clientX - down.current.x;
          const dy = event.clientY - down.current.y;
          down.current = null;
          if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) onTurn(dx < 0 ? 1 : -1);
        }}
      >
        <SpreadView spread={spread} data={data} book={book} side={side} qrs={qrs} onPhotoSwap={onPhotoSwap} watermark={watermark} />
      </div>
      {showPaper && <p className="album-editor__paper-label">{cover ? book.cover : `내지 · ${book.paper}`}</p>}
    </div>
  );
}
