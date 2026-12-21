// ★ 공용 파일 — 전체 화면 틀. 하단 탭 + ＋만들기 바텀시트를 붙인다.
import { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import IntegratedBookAlbumReturn from '../../pages/book/IntegratedBookAlbumReturn.jsx';
import CreateSheet from '../../pages/create/CreateSheet.jsx';
import BottomNav from './BottomNav.jsx';
import './AppLayout.css';

export default function AppLayout() {
  const [isCreateOpen, setCreateOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (!location.state?.openCreate) return;
    setCreateOpen(true);
    const { openCreate, ...remainingState } = location.state;
    navigate(location.pathname + location.search + location.hash, { replace: true, state: remainingState });
  }, [location, navigate]);

  return (
    <div className="app-shell">
      <main className="app-main">
        <Outlet />
      </main>
      <IntegratedBookAlbumReturn />
      <BottomNav onCreateClick={() => setCreateOpen(true)} />
      <CreateSheet open={isCreateOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}
