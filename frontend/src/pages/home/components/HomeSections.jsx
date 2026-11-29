// H-01 홈의 영역별 컴포넌트. 노출 규칙은 노션 「목록 노출 규칙」을 따른다.
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon, PlayIcon, Thumb, formatDuration, formatDurationKo, productLabel } from './HomeUI.jsx';
import { formatDday, formatMonthDay } from '../../../utils/format.js';
import { useAnniversaries } from '../../my/useMy.js'; // MY 파트 훅 — 기념일을 추가 · 수정하면 홈도 같이 갱신된다
import './HomeSections.css';

export function HomeTopBar({ unreadCount }) {
  return (
    <header className="home-top">
      <span className="home-top__logo">RE</span>
      <nav className="home-top__actions" aria-label="홈 도구">
        <Link to="/home/search" className="home-top__btn" aria-label="검색">
          <Icon name="search" size={22} />
        </Link>
        <Link to="/home/notifications" className="home-top__btn" aria-label={unreadCount ? `알림 ${unreadCount}개 안 읽음` : '알림'}>
          <Icon name="bell" size={22} />
          {unreadCount > 0 && <i className="home-top__dot" />}
        </Link>
        <Link to="/cart" className="home-top__btn" aria-label="장바구니">
          <Icon name="cart" size={22} />
        </Link>
      </nav>
    </header>
  );
}

// RE 이야기 배너 — 모든 상태에서 항상 맨 위. A 는 크게, 나머지는 작게.
export function StoryBanner({ stories, large }) {
  const [index, setIndex] = useState(0);
  const trackRef = useRef(null);
  const onScroll = () => {
    const el = trackRef.current;
    if (el) setIndex(Math.round(el.scrollLeft / el.clientWidth));
  };

  return (
    <section className={`home-banner${large ? ' home-banner--large' : ''}`} aria-label="RE 이야기">
      <div className="home-banner__track" ref={trackRef} onScroll={onScroll}>
        {stories.map((s, i) => (
          <Link
            key={s.id}
            to={`/home/stories/${s.id}/watch`}
            className={`home-banner__slide home-banner__slide--${s.tone}${s.thumbnailUrl ? ' has-image' : ''}`}
          >
            {s.thumbnailUrl && <img className="home-banner__img" src={s.thumbnailUrl} alt="" loading={i === 0 ? 'eager' : 'lazy'} />}
            <span className="home-banner__eyebrow">RE 이야기 · {String(i + 1).padStart(2, '0')}</span>
            <strong className="home-banner__title">{s.title}</strong>
            <span className="home-banner__meta">
              {s.familyLabel} · {formatDurationKo(s.durationSec)}
            </span>
            <span className="home-banner__play">
              <span className="home-banner__play-circle">
                <PlayIcon />
              </span>
              이야기 보기
            </span>
          </Link>
        ))}
      </div>
      <div className="home-banner__dots" aria-hidden="true">
        {stories.map((s, i) => (
          <i key={s.id} className={i === index ? 'is-active' : ''} />
        ))}
      </div>
    </section>
  );
}

// 배너 아래 영역은 「에디토리얼」 디자인: 상자 없이 명조 제목 · 굵은 밑줄 · 가는 선으로만 나눈다.
function EdHead({ title, count, right }) {
  return (
    <div className="home-ed__head">
      <h2>{title}</h2>
      {count != null && <em>{count}</em>}
      {right && <span className="home-ed__right">{right}</span>}
    </div>
  );
}

const pad2 = (n) => String(n).padStart(2, '0');

// B: 지금 해야 할 일 — 있을 때만, 최대 2개
export function TodoBox({ todos }) {
  if (!todos.length) return null;
  const shown = todos.slice(0, 2);
  return (
    <section className="home-ed" aria-label="지금 해야 할 일">
      <EdHead
        title="오늘 답해 주세요"
        count={todos.length}
        right={todos.length > 2 ? <Link to="/records">전체 {todos.length}개 ›</Link> : '답해야 다음 단계로 넘어가요'}
      />
      <ul>
        {shown.map((t, i) => (
          <li key={t.id}>
            <Link to={`/records/${t.projectId}`} className="home-ed__row">
              <span className="home-ed__no">{pad2(i + 1)}</span>
              <span className="home-ed__text">
                <strong>
                  {t.kind} · {t.text}
                  {t.dday != null && <i className="home-ed__due">D-{t.dday}</i>}
                </strong>
                <small>
                  {t.project} · {t.sub}
                </small>
              </span>
              <span className="home-ed__go">확인하기 ›</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// B: 만들고 있는 책
export function ProjectLine({ project }) {
  if (!project) return null;
  return (
    <section className="home-ed">
      <EdHead title="만들고 있는 책" />
      <Link to={`/records/${project.id}`} className="home-ed__book">
        <span className="home-ed__cover">{project.title}</span>
        <span className="home-ed__text">
          <strong>
            {project.title} · {project.stepLabel}
          </strong>
          <small>{project.sub}</small>
          {project.totalSteps > 0 && (
            <span className="home-ed__steps" aria-label={`${project.totalSteps}단계 중 ${project.step}단계`}>
              {Array.from({ length: project.totalSteps }, (_, i) => (
                <i key={i} className={i < project.step ? 'is-done' : ''} />
              ))}
            </span>
          )}
          <span className="home-ed__link">이어서 만들기 →</span>
        </span>
      </Link>
    </section>
  );
}

// B·C·D: 다가오는 기념일 — MY › 기념일과 같은 목록(GET /my/anniversaries)을 가까운 순으로 3개까지
//   첫 줄은 큰 D-day(누르면 기념일 선물 만들기), 나머지는 한 줄씩. 등록한 게 없으면 등록 안내 한 줄.
export function DdayCard() {
  const query = useAnniversaries();
  if (!query.data) return null; // 불러오는 중 · 실패면 자리를 비워 둔다 (홈 전체를 막지 않게)

  const [first, ...rest] = query.data
    .filter((a) => a.dday !== null && a.dday >= 0)
    .sort((a, b) => a.dday - b.dday)
    .slice(0, 3);

  return (
    <section className="home-ed">
      <EdHead title="다가오는 날" right={<Link to="/my/anniversaries">관리 ›</Link>} />
      {!first ? (
        <Link to="/my/anniversaries?add=1" className="home-ed__row">
          <span className="home-ed__text">
            <strong>기념일을 등록해 두세요</strong>
            <small>생일 · 결혼기념일에 맞춰 미리 알려드려요</small>
          </span>
          <Icon name="chevron" size={16} className="home-ed__chev" />
        </Link>
      ) : (
        <>
          {/* 누르면 ＋만들기 시트를 연다 (AppLayout 이 state.openCreate 를 본다) */}
          <Link to="/" state={{ openCreate: true }} replace className="home-ed__row home-ed__dday">
            <span className="home-ed__big">
              {first.dday === 0 ? '오늘' : first.dday}
              {first.dday > 0 && <small>일</small>}
            </span>
            <span className="home-ed__text">
              <strong>
                {first.name} · {formatMonthDay(first.nextDate)}
              </strong>
              <small>지금 시작하면 날짜에 맞춰 받을 수 있어요</small>
            </span>
            <Icon name="chevron" size={16} className="home-ed__chev" />
          </Link>
          {rest.map((a) => (
            <Link key={a.id} to="/my/anniversaries" className="home-ed__row home-ed__anniv">
              <span className={`home-ed__dtag${a.dday <= 30 ? ' is-soon' : ''}`}>{formatDday(a.dday)}</span>
              <strong>{a.name}</strong>
              <small>{formatMonthDay(a.nextDate)}</small>
            </Link>
          ))}
        </>
      )}
    </section>
  );
}

// 사진 위에 글을 얹은 큰 추천 카드
function RecoFeature({ reco, eyebrow }) {
  return (
    <Link to={`/home/recommendations/${reco.id}`} className="home-ed__feature">
      <Thumb tone="paper" className="home-ed__feature-img" src={reco.thumbnailUrl} />
      <span className="home-ed__feature-text">
        {eyebrow && <small>{eyebrow}</small>}
        <strong>{reco.title}</strong>
        <small>
          {productLabel(reco.productType)} · {reco.reason} · 살펴보기 ›
        </small>
      </span>
    </Link>
  );
}

// B·D: 추천 1개
export function RecoCard({ reco, title }) {
  if (!reco) return null;
  return (
    <section className="home-ed">
      <EdHead title={title} right="보관함 기준" />
      <RecoFeature reco={reco} />
    </section>
  );
}

// C: 가장 추천 1개 + 가로 목록
export function RecoShowcase({ recos, photoCount, userName }) {
  if (!recos.length) return null;
  const [top, ...rest] = recos;
  return (
    <section className="home-ed">
      <EdHead title={`${userName} 님 보관함으로`} right={`사진 ${photoCount.toLocaleString('ko-KR')}장`} />
      <RecoFeature reco={top} eyebrow={`가장 추천 · ${top.photoCount}장`} />
      <ul className="home-rail">
        {rest.slice(0, 5).map((r) => (
          <li key={r.id}>
            <Link to={`/home/recommendations/${r.id}`} className="home-rail__item">
              <Thumb tone="paper" className="home-rail__thumb" src={r.thumbnailUrl} />
              <strong>{r.title}</strong>
              <small>{productLabel(r.productType)}</small>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// D: 내 책장
export function ShelfCard({ book }) {
  if (!book) return null;
  return (
    <section className="home-ed">
      <EdHead title="내 책장" right={<Link to="/records/shelf">완성된 책 {book.totalBooks}권 ›</Link>} />
      <div className="home-ed__book">
        <span className="home-ed__cover home-ed__cover--done">{book.title}</span>
        <span className="home-ed__text">
          <small className="home-ed__kicker">{productLabel(book.productType)}</small>
          <strong className="home-ed__serif">{book.title}</strong>
          <small>{book.sub}</small>
          <span className="home-ed__links">
            <Link to={`/records/${book.id}`}>디지털로 보기 ›</Link>
            <Link to={`/product/${book.productType}`} className="home-ed__link">
              한 권 더 만들기 →
            </Link>
          </span>
        </span>
      </div>
    </section>
  );
}

// A: 이런 기록, 집에 있나요?
export function PromptList({ prompts, onOpen }) {
  if (!prompts.length) return null;
  return (
    <section className="home-ed">
      <EdHead title="이런 기록, 집에 있나요?" right="눌러서 시작" />
      <ul>
        {prompts.map((p, i) => (
          <li key={p.id}>
            <button type="button" className="home-ed__row" onClick={() => onOpen(p.id)}>
              <span className="home-ed__no">{pad2(i + 1)}</span>
              <span className="home-ed__text">
                <strong>{p.question}</strong>
                <small>→ {p.answerHint}</small>
              </span>
              <Icon name="chevron" size={16} className="home-ed__chev" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

// A: 시기 제안 1개
export function SeasonCard({ guide }) {
  if (!guide) return null;
  return (
    <section className="home-ed">
      <EdHead title="지금 남기기 좋은 기록" right={guide.seasonLabel} />
      <Link to={`/home/guides/${guide.id}`} className="home-ed__row">
        <span className="home-ed__text">
          <strong className="home-ed__serif">{guide.title}</strong>
          <small>가이드 보기</small>
        </span>
        <Icon name="chevron" size={16} className="home-ed__chev" />
      </Link>
    </section>
  );
}

// 모든 상태: 다른 가족의 이야기 — 항상 맨 아래
export function StoryRail({ stories }) {
  if (!stories.length) return null;
  return (
    <section>
      <div className="home-section-title">
        <h2>다른 가족의 이야기</h2>
        <Link to="/home/stories">전체 ›</Link>
      </div>
      <ul className="home-rail">
        {stories.slice(0, 10).map((s) => (
          <li key={s.id}>
            <Link to={`/home/stories/${s.id}`} className="home-rail__item">
              <Thumb tone={s.tone} className="home-rail__thumb" src={s.thumbnailUrl}>
                <span className="home-rail__time">{formatDuration(s.durationSec)}</span>
              </Thumb>
              <span className="home-chip">{productLabel(s.category)}</span>
              <strong>{s.title}</strong>
              <small>{s.familyLabel}</small>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
