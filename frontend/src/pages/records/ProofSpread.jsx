// 시안 펼침 미리보기 + 좌우 넘기기 + 아래 썸네일 줄. 미리보기에는 워터마크를 넣는다.
//   selectable 이면 썸네일을 눌러 쪽을 고를 수 있다 (N-04 수정 요청).
import { useRef } from 'react';
import Icon from '../../components/common/Icon.jsx';
import PhotoTile from '../../components/common/PhotoTile.jsx';
import './ProofSpread.css';

export function toSpreads(pages) {
  const spreads = [];
  for (let i = 0; i < pages.length; i += 2) spreads.push(pages.slice(i, i + 2));
  return spreads;
}

function PhotoPage({ page }) {
  // 고객이 고른 사진 한 장 + 사진 정보 한 줄 (사진첩에서 만든 내용 그대로)
  return (
    <div className="proof-page proof-page--photo">
      {page.imageUrl ? (
        <img className="proof-page__image" src={page.imageUrl} alt={page.caption ?? `${page.no}쪽 사진`} loading="lazy" />
      ) : (
        <PhotoTile tone={page.no % 6} className="proof-page__photo proof-page__photo--tall" />
      )}
      {page.caption && <span className="proof-page__caption">{page.caption}</span>}
      <span className="proof-page__no">{page.no}</span>
    </div>
  );
}

function MockPage({ page }) {
  if (page.photoId) return <PhotoPage page={page} />;
  // 레이아웃 3종을 돌려 쓴다 (운영자가 실제 쪽 이미지를 올리면 이미지로 교체)
  return (
    <div className={`proof-page proof-page--layout-${page.layout ?? 0}`}>
      {page.layout === 1 ? (
        <>
          <span className="proof-page__line" style={{ width: '55%' }} />
          <PhotoTile tone={page.tone} className="proof-page__photo proof-page__photo--tall" />
          <span className="proof-page__line" style={{ width: '80%' }} />
          <span className="proof-page__line" style={{ width: '60%' }} />
        </>
      ) : (
        <>
          <PhotoTile tone={page.tone} className="proof-page__photo" />
          <span className="proof-page__line" style={{ width: '70%' }} />
          <span className="proof-page__line" style={{ width: '45%' }} />
          <PhotoTile tone={(page.tone + 2) % 6} className="proof-page__photo proof-page__photo--short" />
        </>
      )}
      <span className="proof-page__no">{page.no}</span>
    </div>
  );
}

export default function ProofSpread({ spreads, index, pageCount, onChange, selectable = false, selectedPages = [], onTogglePage }) {
  const touchX = useRef(null);
  const spread = spreads[index] ?? [];
  const go = (next) => onChange(Math.max(0, Math.min(spreads.length - 1, next)));
  const range = spread.length === 2 ? `${spread[0].no}–${spread[1].no}쪽` : `${spread[0]?.no}쪽`;

  return (
    <div className="proof-spread">
      <div
        className="proof-spread__stage"
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
          touchX.current = null;
        }}
      >
        {spread.map((page) =>
          selectable ? (
            <button
              key={page.no}
              type="button"
              className={`proof-spread__page-btn${selectedPages.includes(page.no) ? ' is-selected' : ''}`}
              aria-pressed={selectedPages.includes(page.no)}
              aria-label={`${page.no}쪽 ${selectedPages.includes(page.no) ? '선택 해제' : '고치기'}`}
              onClick={() => onTogglePage(page.no)}
            >
              <MockPage page={page} />
            </button>
          ) : (
            <MockPage key={page.no} page={page} />
          ),
        )}
        <span className="proof-spread__watermark" aria-hidden="true">
          RE 미리보기
        </span>
        <button type="button" className="proof-spread__nav is-prev" onClick={() => go(index - 1)} disabled={index === 0} aria-label="이전 쪽">
          <Icon name="back" size={18} />
        </button>
        <button
          type="button"
          className="proof-spread__nav is-next"
          onClick={() => go(index + 1)}
          disabled={index >= spreads.length - 1}
          aria-label="다음 쪽"
        >
          <Icon name="chevron" size={18} />
        </button>
      </div>
      <p className="proof-spread__range">
        {range} / {pageCount}쪽
      </p>
      <div className="proof-spread__thumbs" role="tablist" aria-label="쪽 목록">
        {spreads.map((s, i) => (
          <button
            key={s[0].no}
            type="button"
            role="tab"
            aria-selected={i === index}
            aria-label={`${s[0].no}쪽`}
            className={`proof-spread__thumb${i === index ? ' is-active' : ''}${
              s.some((p) => selectedPages.includes(p.no)) ? ' has-selection' : ''
            }`}
            onClick={() => go(i)}
          >
            {s[0].no}
          </button>
        ))}
      </div>
    </div>
  );
}
