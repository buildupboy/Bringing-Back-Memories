// H-08 시기별 가이드 — 체크 상태는 저장해서 다시 들어와도 유지한다.
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QueryState, SubHeader } from './components/HomeUI.jsx';
import { useSaveGuideProgress, useSeasonGuide } from './useHomeQueries.js';
import './HomeSubPages.css';

export default function SeasonGuidePage() {
  const { guideId } = useParams();
  const query = useSeasonGuide(guideId);
  const save = useSaveGuideProgress(guideId);
  const [localChecked, setLocalChecked] = useState(null);
  const [shared, setShared] = useState(false);
  const guide = query.data;
  // 처음에는 서버에 저장된 체크 상태, 한 번 누른 뒤부터는 화면 상태를 쓴다
  const checked = localChecked ?? new Set(guide?.checkedItems ?? []);

  function toggle(id) {
    const next = new Set(checked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setLocalChecked(next);
    save.mutate([...next]);
  }

  async function shareToFamily() {
    const url = `${window.location.origin}/home/guides/${guideId}`;
    const text = `${guide.title} — 찍기 전에 이것만 봐 주세요`;
    if (navigator.share) await navigator.share({ title: guide.title, text, url }).catch(() => {});
    else {
      await navigator.clipboard?.writeText(url);
      setShared(true);
    }
  }

  return (
    <section className="home-subpage">
      <SubHeader title={guide ? `${guide.seasonLabel} 가이드` : '가이드'} />
      <QueryState query={query} label="가이드" />
      {guide && (
        <div className="home-subpage__body">
          <div className="guide-hero">
            <span className="guide-hero__dday">
              {guide.seasonLabel}까지 D-{guide.dday}
            </span>
            <small>지금 남기기 좋은 기록</small>
            <strong>{guide.title}</strong>
            <small>{guide.lead}</small>
          </div>

          <section>
            <div className="home-section-title">
              <h2>찍기 전 체크리스트</h2>
              <span>
                {checked.size} / {guide.checklist.length}
              </span>
            </div>
            <ul className="home-card guide-list">
              {guide.checklist.map((c) => (
                <li key={c.id}>
                  <button type="button" className="guide-list__row" aria-pressed={checked.has(c.id)} onClick={() => toggle(c.id)}>
                    <span className={`guide-list__check${checked.has(c.id) ? ' is-on' : ''}`}>{checked.has(c.id) ? '✓' : ''}</span>
                    <span className="story-detail__book-text">
                      <strong>{c.title}</strong>
                      <small>{c.desc}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <div className="home-section-title">
              <h2>찍으면서 물어볼 질문</h2>
            </div>
            <div className="home-chips">
              {guide.questions.map((q) => (
                <span key={q} className="home-chip home-chip--muted">
                  {q}
                </span>
              ))}
            </div>
          </section>
          {shared && <p className="home-subpage__hint">링크를 복사했어요. 가족 단톡방에 붙여 넣어 주세요.</p>}
        </div>
      )}

      {guide && (
        <div className="home-footer">
          <button type="button" className="home-btn home-btn--sub" onClick={shareToFamily}>
            가족에게 보내기
          </button>
          {/* 앱 안 카메라는 없다. 기본 카메라로 찍고 레시피 추가 흐름으로 이어진다 */}
          <Link to={`/product/${guide.productType}`} className="home-btn">
            촬영 시작
          </Link>
        </div>
      )}
    </section>
  );
}
