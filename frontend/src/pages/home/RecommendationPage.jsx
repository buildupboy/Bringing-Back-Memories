// H-06 추천 상세 — 규칙 기반으로 묶은 보관함 자료. 사진을 빼고 시작할 수 있다.
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Icon, QueryState, SubHeader, Thumb, productLabel } from './components/HomeUI.jsx';
import { useDismissRecommendation, useRecommendation } from './useHomeQueries.js';
import './HomeSubPages.css';

const TONES = ['warm', 'sepia', 'paper'];
const SHOWN = 7;

export default function RecommendationPage() {
  const { recoId } = useParams();
  const navigate = useNavigate();
  const query = useRecommendation(recoId);
  const dismiss = useDismissRecommendation();
  const [excluded, setExcluded] = useState(() => new Set());
  const reco = query.data;
  const selectedCount = reco ? reco.photoCount - excluded.size : 0;

  const toggle = (i) =>
    setExcluded((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  function later() {
    dismiss.mutate(recoId, { onSettled: () => navigate('/', { replace: true }) });
  }

  return (
    <section className="home-subpage">
      <SubHeader title="추천" />
      <QueryState query={query} label="추천" />
      {reco && (
        <div className="home-subpage__body">
          <div className="story-detail__head">
            <span className="home-chip">{productLabel(reco.productType)}</span>
            <h2>{reco.title}</h2>
            <p>{reco.groupedBy}</p>
          </div>

          <ul className="reco-grid">
            {Array.from({ length: Math.min(SHOWN, reco.photoCount) }, (_, i) => (
              <li key={i}>
                <button
                  type="button"
                  className={`reco-grid__item${excluded.has(i) ? ' is-excluded' : ''}`}
                  aria-pressed={!excluded.has(i)}
                  aria-label={`자료 ${i + 1} ${excluded.has(i) ? '다시 넣기' : '빼기'}`}
                  onClick={() => toggle(i)}
                >
                  <Thumb tone={TONES[i % 3]} className="reco-grid__thumb" />
                  <span className="reco-grid__check">{excluded.has(i) ? '' : '✓'}</span>
                </button>
              </li>
            ))}
            {reco.photoCount > SHOWN && (
              <li>
                <span className="reco-grid__more">+{reco.photoCount - SHOWN}</span>
              </li>
            )}
          </ul>
          <p className="home-subpage__hint">
            빼고 싶은 자료는 눌러서 해제해요{reco.restoreCount ? ` · 흐린 자료 ${reco.restoreCount}개는 복원 포함` : ''}
          </p>

          <section className="home-card reco-summary">
            <div className="home-section-title">
              <h2>이렇게 만들어져요</h2>
            </div>
            <div className="reco-summary__row">
              <span className="home-shelf__cover" />
              <span className="story-detail__book-text">
                <strong>{reco.bookSummary.title}</strong>
                <small>{reco.bookSummary.spec}</small>
              </span>
            </div>
          </section>

          {reco.anniversary && (
            <div className="home-card reco-anniversary">
              <Icon name="gift" size={20} />
              <span className="story-detail__book-text">
                <strong>{reco.anniversary.label}</strong>
                <small>{reco.anniversary.note}</small>
              </span>
            </div>
          )}
        </div>
      )}

      {reco && (
        <div className="home-footer">
          <button type="button" className="home-btn home-btn--sub reco-footer__later" onClick={later} disabled={dismiss.isPending}>
            나중에
          </button>
          {selectedCount > 0 ? (
            <Link to={`/product/${reco.productType}?recommendation=${reco.id}`} className="home-btn reco-footer__start">
              이 자료로 시작하기
            </Link>
          ) : (
            <button type="button" className="home-btn reco-footer__start" disabled>
              자료를 1개 이상 골라 주세요
            </button>
          )}
        </div>
      )}
    </section>
  );
}
