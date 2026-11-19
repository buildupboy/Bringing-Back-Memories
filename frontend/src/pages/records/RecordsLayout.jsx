// 내 기록 — 진행 중 / 책장 세그먼트. (별도 탭 아님)
import { Outlet } from 'react-router-dom';
import SegmentedTabs from '../../components/common/SegmentedTabs.jsx';

const SEGMENTS = [
  { to: '/records', label: '진행 중', end: true },
  { to: '/records/shelf', label: '책장' },
];

export default function RecordsLayout() {
  return (
    <section className="page">
      <h1 className="page__title">내 기록</h1>
      <SegmentedTabs items={SEGMENTS} />
      <Outlet />
    </section>
  );
}
