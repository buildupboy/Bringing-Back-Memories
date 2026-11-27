// H-10 검색 — 내 기록 + 다른 가족 이야기 통합 검색. 2글자 이상, 입력이 멈추고 0.3초 뒤 요청.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon, SubHeader, formatDuration } from './components/HomeUI.jsx';
import { useRecentSearches, useSearch, useStories } from './useHomeQueries.js';
import './HomeSubPages.css';

const SCOPES = [
  { value: 'all', name: '전체' },
  { value: 'mine', name: '내 기록' },
  { value: 'stories', name: '다른 가족 이야기' },
];

function Highlight({ text, term }) {
  const i = term ? text.toLowerCase().indexOf(term.toLowerCase()) : -1;
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + term.length)}</mark>
      {text.slice(i + term.length)}
    </>
  );
}

export default function SearchPage() {
  const [input, setInput] = useState('');
  const [term, setTerm] = useState('');
  const [scope, setScope] = useState('all');

  useEffect(() => {
    const t = setTimeout(() => setTerm(input.trim()), 300);
    return () => clearTimeout(t);
  }, [input]);

  const result = useSearch(term, scope);
  const recent = useRecentSearches();
  const { data: stories = [] } = useStories();
  const searching = term.length >= 2;
  const empty = searching && result.data && !result.data.mine.length && !result.data.stories.length;

  return (
    <section className="home-subpage">
      <SubHeader title="검색" />
      <div className="home-subpage__body">
        <label className="search-box">
          <Icon name="search" size={18} />
          <input
            autoFocus
            type="search"
            value={input}
            placeholder="사람, 연도, 장소, 음식으로 찾기"
            onChange={(e) => setInput(e.target.value)}
          />
          {input && (
            <button type="button" aria-label="지우기" onClick={() => setInput('')}>
              <Icon name="close" size={16} />
            </button>
          )}
        </label>

        <div className="home-filters">
          {SCOPES.map((s) => (
            <button key={s.value} type="button" className={scope === s.value ? 'is-active' : ''} onClick={() => setScope(s.value)}>
              {s.name}
            </button>
          ))}
        </div>

        {!searching && (
          <section>
            <div className="home-section-title">
              <h2>최근 찾은 것</h2>
            </div>
            <div className="home-chips">
              {recent.data?.map((r) => (
                <button key={r} type="button" className="home-chip home-chip--muted" onClick={() => setInput(r)}>
                  {r}
                </button>
              ))}
            </div>
          </section>
        )}

        {searching && result.isPending && <p className="home-state">찾는 중…</p>}

        {empty && (
          <section>
            <p className="home-state">‘{term}’에 대한 기록이 없어요.</p>
            <div className="home-section-title">
              <h2>이런 이야기는 어때요?</h2>
            </div>
            <ul className="home-card search-list">
              {stories.slice(0, 3).map((s) => (
                <li key={s.id}>
                  <Link to={`/home/stories/${s.id}`} className="noti-row">
                    <span className="home-prompts__icon">
                      <Icon name="heart" size={18} />
                    </span>
                    <span className="story-detail__book-text">
                      <strong>{s.title}</strong>
                      <small>{s.familyLabel}</small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {searching && result.data?.mine.length > 0 && (
          <section>
            <div className="home-section-title">
              <h2>내 기록</h2>
              <span>{result.data.mine.length}</span>
            </div>
            <ul className="home-card search-list">
              {result.data.mine.slice(0, 5).map((r) => (
                <li key={r.id}>
                  <Link to={r.to} className="noti-row">
                    <span className="home-prompts__icon">
                      <Icon name={r.icon} size={18} />
                    </span>
                    <span className="story-detail__book-text">
                      <strong>
                        <Highlight text={r.title} term={term} />
                      </strong>
                      <small>{r.sub}</small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {searching && result.data?.stories.length > 0 && (
          <section>
            <div className="home-section-title">
              <h2>다른 가족 이야기</h2>
              <span>{result.data.stories.length}</span>
            </div>
            <ul className="home-card search-list">
              {result.data.stories.slice(0, 5).map((s) => (
                <li key={s.id}>
                  <Link to={`/home/stories/${s.id}`} className="noti-row">
                    <span className="home-prompts__icon">
                      <Icon name="heart" size={18} />
                    </span>
                    <span className="story-detail__book-text">
                      <strong>
                        <Highlight text={s.title} term={term} />
                      </strong>
                      <small>
                        {s.familyLabel} · 영상 {formatDuration(s.durationSec)}
                      </small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </section>
  );
}
