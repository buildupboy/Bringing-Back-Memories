// 링크 기반 세그먼트 탭. items: [{ to, label, end? }]
import { NavLink } from 'react-router-dom';
import './SegmentedTabs.css';

export default function SegmentedTabs({ items }) {
  return (
    <div className="segmented" role="tablist">
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          role="tab"
          className={({ isActive }) => `segmented__item${isActive ? ' is-active' : ''}`}
        >
          {item.label}
        </NavLink>
      ))}
    </div>
  );
}
