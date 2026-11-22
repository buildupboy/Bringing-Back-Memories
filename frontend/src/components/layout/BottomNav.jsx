// ★ 공용 파일 — 하단 탭 4개(확정): 홈 / ＋만들기 / 내 기록 / MY
// ＋만들기 는 탭(라우트)이 아니라 바텀시트를 여는 버튼이다.
import { NavLink } from 'react-router-dom';
import './BottomNav.css';

const tabClass = ({ isActive }) => `bottom-nav__tab${isActive ? ' is-active' : ''}`;

function Icon({ d }) {
  return (
    <svg className="bottom-nav__icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

const ICON = {
  home: 'M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z',
  records: 'M6 3h9l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm3 8h6m-6 4h6',
  my: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7 9a7 7 0 0 1 14 0',
};

export default function BottomNav({ onCreateClick }) {
  return (
    <nav className="bottom-nav" aria-label="하단 메뉴">
      <NavLink to="/" end className={tabClass}>
        <Icon d={ICON.home} />
        <span>홈</span>
      </NavLink>

      <button type="button" className="bottom-nav__tab bottom-nav__create" onClick={onCreateClick}>
        <span className="bottom-nav__create-circle" aria-hidden="true">＋</span>
        <span>만들기</span>
      </button>

      <NavLink to="/records" className={tabClass}>
        <Icon d={ICON.records} />
        <span>내 기록</span>
      </NavLink>

      <NavLink to="/my" className={tabClass}>
        <Icon d={ICON.my} />
        <span>MY</span>
      </NavLink>
    </nav>
  );
}
