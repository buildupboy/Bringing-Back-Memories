// H-04 다른 가족 이야기 목록
import { Link, useSearchParams } from 'react-router-dom';
import { PRODUCTS } from '../../constants/products.js';
import { PlayIcon, QueryState, SubHeader, Thumb, formatDuration, productLabel } from './components/HomeUI.jsx';
import { useStories } from './useHomeQueries.js';
import './HomeSubPages.css';

const FILTERS = [{ type: 'all', name: '전체' }, ...PRODUCTS];

export default function StoryListPage() {
  const [params, setParams] = useSearchParams();
  const category = params.get('category') ?? 'all';
  const query = useStories(category);

  return (
    <section className="home-subpage">
      <SubHeader title="다른 가족의 이야기" />
      <div className="home-subpage__body">
        <div className="home-filters" role="tablist">
          {FILTERS.map((f) => (
            <button
              key={f.type}
              type="button"
              role="tab"
              aria-selected={category === f.type}
              className={category === f.type ? 'is-active' : ''}
              onClick={() => setParams(f.type === 'all' ? {} : { category: f.type }, { replace: true })}
            >
              {f.name}
            </button>
          ))}
        </div>

        <QueryState query={query} label="이야기" />
        {query.data?.length === 0 && <p className="home-state">아직 이 품목의 이야기가 없어요.</p>}

        <ul className="story-list">
          {query.data?.map((s) => (
            <li key={s.id}>
              {/* 유튜브 목록처럼: 16:9 썸네일 + 재생 시간, 아래에 제목 두 줄과 정보 한 줄 */}
              <Link to={`/home/stories/${s.id}`} className="story-list__item">
                <Thumb tone={s.tone} className="story-list__thumb" src={s.thumbnailUrl}>
                  <span className="story-list__time">
                    <PlayIcon size={11} />
                    {formatDuration(s.durationSec)}
                  </span>
                </Thumb>
                <strong className="story-list__title">{s.title}</strong>
                <small className="story-list__meta">
                  {[productLabel(s.category), s.familyLabel, s.publishedLabel].filter(Boolean).join(' · ')}
                </small>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
