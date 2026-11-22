// ★ 공용 파일 — 전체 화면 틀. 하단 탭 + ＋만들기 바텀시트를 붙인다.
import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import CreateSheet from '../../pages/create/CreateSheet.jsx';
import BottomNav from './BottomNav.jsx';
import './AppLayout.css';

export default function AppLayout() {
  const [isCreateOpen, setCreateOpen] = useState(false);

  return (
    <div className="app-shell">
      <main className="app-main">
        <Outlet />
      </main>
      <BottomNav onCreateClick={() => setCreateOpen(true)} />
      <CreateSheet open={isCreateOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}
