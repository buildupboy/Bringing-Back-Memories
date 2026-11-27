// 내 기록 — 진행 중 / 책장 세그먼트. (별도 탭 아님)
import { Outlet } from 'react-router-dom';
import SegmentedTabs from '../../components/common/SegmentedTabs.jsx';
import '../../components/common/ui.css';
import { useProjects } from './useRecords.js';

export default function RecordsLayout() {
  const { data } = useProjects('in_progress');
  const counts = data?.counts;
  const segments = [
    { to: '/records', label: counts ? `진행 중 ${counts.inProgress}` : '진행 중', end: true },
    { to: '/records/shelf', label: counts ? `책장 ${counts.shelf}` : '책장' },
  ];

  return (
    <section className="page">
      <h1 className="page__title">내 기록</h1>
      <SegmentedTabs items={segments} />
      <Outlet />
    </section>
  );
}
