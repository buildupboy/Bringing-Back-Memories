// ★ 공용 파일 — 본인 라우트 줄만 추가하고 남의 줄은 건드리지 마라.
// ＋만들기 는 라우트가 아니다. AppLayout 의 바텀시트(pages/create/CreateSheet.jsx)다.
import { createBrowserRouter } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout.jsx';
import LetterBook, { DigitalBook } from './pages/memories/LetterBook.jsx';
import NfcMaker, { MemoryPlayback } from './pages/memories/NfcMaker.jsx';

import AnniversaryPage from './pages/anniversary/AnniversaryPage.jsx';
import GatherPage from './pages/gather/GatherPage.jsx';
import HomePage from './pages/home/HomePage.jsx';
import LoginPage from './pages/my/LoginPage.jsx';
import MyPage from './pages/my/MyPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import ProductPage from './pages/product/ProductPage.jsx';
import InProgressPage from './pages/records/InProgressPage.jsx';
import ProjectDetailPage from './pages/records/ProjectDetailPage.jsx';
import RecordsLayout from './pages/records/RecordsLayout.jsx';
import ShelfPage from './pages/records/ShelfPage.jsx';

// 개발 시연 모드: 제거할 때 이 라우트와 pages/memories/demo 폴더를 삭제한다.
const demoRoutes = import.meta.env.DEV ? [{
  path: '/demo/memories',
  lazy: async () => { const { default: Component } = await import('./pages/memories/demo/DemoWalkthrough.jsx'); return { Component }; },
}] : [];

export const router = createBrowserRouter([
  ...demoRoutes,
  { path: '/make/letter-book', element: <LetterBook /> },
  { path: '/make/nfc-keyring', element: <NfcMaker /> },
  { path: '/digital-book/:id', element: <DigitalBook /> },
  { path: '/memory/:token', element: <MemoryPlayback /> },
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/product/:type', element: <ProductPage /> },
      {
        path: '/records',
        children: [
          {
            element: <RecordsLayout />, // 진행 중 / 책장 세그먼트
            children: [
              { index: true, element: <InProgressPage /> },
              { path: 'shelf', element: <ShelfPage /> },
            ],
          },
          { path: ':projectId', element: <ProjectDetailPage /> },
        ],
      },
      { path: '/gather/:projectId', element: <GatherPage /> },
      { path: '/anniversary', element: <AnniversaryPage /> },
      { path: '/my', element: <MyPage /> },
      { path: '/my/login', element: <LoginPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);


