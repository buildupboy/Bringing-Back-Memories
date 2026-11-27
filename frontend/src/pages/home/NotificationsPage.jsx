// H-09 알림
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { Icon, QueryState, SubHeader } from './components/HomeUI.jsx';
import { useNotifications, useReadAllNotifications, useReadNotification } from './useHomeQueries.js';
import './HomeSubPages.css';

const FILTERS = [
  { type: 'all', name: '전체' },
  { type: 'my_book', name: '내 책' },
  { type: 'family', name: '가족' },
  { type: 're_news', name: 'RE 소식' },
];
const GROUPS = ['오늘', '이번 주', '이전'];

export default function NotificationsPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const type = params.get('type') ?? 'all';
  const query = useNotifications(type);
  const readOne = useReadNotification();
  const readAll = useReadAllNotifications();

  function open(n) {
    if (!n.read) readOne.mutate(n.id);
    if (n.to) navigate(n.to);
  }

  return (
    <section className="home-subpage">
      <SubHeader
        title="알림"
        action={
          <button type="button" onClick={() => readAll.mutate()} disabled={readAll.isPending}>
            모두 읽음
          </button>
        }
      />
      <div className="home-subpage__body">
        {import.meta.env.DEV && (
          <div className="home-preview" aria-label="개발용 바로가기">
            <span>개발용 바로가기</span>
            {/* 장바구니 진입 위치(홈 상단 아이콘 등)가 정해지기 전까지 여기서 연다 */}
            <Link to="/cart" className="home-preview__link">
              장바구니 ›
            </Link>
          </div>
        )}

        <div className="home-filters" role="tablist">
          {FILTERS.map((f) => (
            <button
              key={f.type}
              type="button"
              role="tab"
              aria-selected={type === f.type}
              className={type === f.type ? 'is-active' : ''}
              onClick={() => setParams(f.type === 'all' ? {} : { type: f.type }, { replace: true })}
            >
              {f.name}
            </button>
          ))}
        </div>

        <QueryState query={query} label="알림" />
        {query.data?.length === 0 && <p className="home-state">새 알림이 없어요.</p>}

        {GROUPS.map((g) => {
          const items = query.data?.filter((n) => n.group === g) ?? [];
          if (!items.length) return null;
          return (
            <section key={g}>
              <h2 className="noti-group">{g}</h2>
              <ul>
                {items.map((n) => (
                  <li key={n.id}>
                    <button type="button" className="noti-row" onClick={() => open(n)}>
                      <span className="home-prompts__icon">
                        <Icon name={n.icon} size={18} />
                      </span>
                      <span className="story-detail__book-text">
                        <strong>{n.title}</strong>
                        <small>
                          {n.sub} · {n.time}
                        </small>
                      </span>
                      {!n.read && <i className="noti-row__dot" aria-label="안 읽음" />}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </section>
  );
}
