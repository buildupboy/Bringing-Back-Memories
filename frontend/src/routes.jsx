// ★ 공용 파일 — 본인 라우트 줄만 추가하고 남의 줄은 건드리지 마라.
// ＋만들기 는 라우트가 아니다. AppLayout 의 바텀시트(pages/create/CreateSheet.jsx)다.
import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout.jsx';
import AlbumStartPage from './pages/album/AlbumStartPage.jsx';
import AlbumTutorialPage from './pages/album/AlbumTutorialPage.jsx';
import AlbumMethodPage from './pages/album/AlbumMethodPage.jsx';
import AlbumCollectPage from './pages/album/AlbumCollectPage.jsx';
import AlbumRecurringPage from './pages/album/AlbumRecurringPage.jsx';
import AlbumUploadPage from './pages/album/AlbumUploadPage.jsx';
import AlbumMailPage from './pages/album/AlbumMailPage.jsx';
import AlbumSharedPage from './pages/album/AlbumSharedPage.jsx';
import AlbumDuplicatesPage from './pages/album/AlbumDuplicatesPage.jsx';
import AlbumPhotosPage from './pages/album/AlbumPhotosPage.jsx';
import AlbumVoicePage from './pages/album/AlbumVoicePage.jsx';
import AlbumVoiceSelectPage from './pages/album/AlbumVoiceSelectPage.jsx';
import AlbumJoinPage from './pages/album/AlbumJoinPage.jsx';
import AlbumLoginPage from './pages/album/AlbumLoginPage.jsx';
import AlbumVoiceTextPage from './pages/album/AlbumVoiceTextPage.jsx';
import AlbumContentPage from './pages/album/AlbumContentPage.jsx';
import LetterBook, { DigitalBook } from './pages/memories/LetterBook.jsx';
import NfcMaker, { MemoryPlayback } from './pages/memories/NfcMaker.jsx';

import AnniversaryPage from './pages/anniversary/AnniversaryPage.jsx';
import CartPage from './pages/cart/CartPage.jsx';
import GatherPage from './pages/gather/GatherPage.jsx';
import HomePage from './pages/home/HomePage.jsx';
import NotificationsPage from './pages/home/NotificationsPage.jsx';
import RecommendationPage from './pages/home/RecommendationPage.jsx';
import SearchPage from './pages/home/SearchPage.jsx';
import SeasonGuidePage from './pages/home/SeasonGuidePage.jsx';
import ShowcaseBookPage from './pages/home/ShowcaseBookPage.jsx';
import StoryDetailPage from './pages/home/StoryDetailPage.jsx';
import StoryListPage from './pages/home/StoryListPage.jsx';
import StoryWatchPage from './pages/home/StoryWatchPage.jsx';
import LoginPage from './pages/my/LoginPage.jsx';
import MyPage from './pages/my/MyPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import ProductPage from './pages/product/ProductPage.jsx';
import InProgressPage from './pages/records/InProgressPage.jsx';
import ProjectDetailPage from './pages/records/ProjectDetailPage.jsx';
import RecordsLayout from './pages/records/RecordsLayout.jsx';
import ShelfPage from './pages/records/ShelfPage.jsx';
import { recipeRoutes } from './pages/recipe/recipe.routes.jsx';

const AlbumRestorePage = lazy(() => import('./pages/album/AlbumRestorePage.jsx'));
const AlbumDesignPage = lazy(() => import('./pages/album/AlbumDesignPage.jsx'));
const AlbumQrPage = lazy(() => import('./pages/album/AlbumQrPage.jsx'));
const AlbumVideoQrPage = lazy(() => import('./pages/album/AlbumVideoQrPage.jsx'));
const AlbumQrPlayPage = lazy(() => import('./pages/album/AlbumQrCode.jsx'));
const AlbumOrderPage = lazy(() => import('./pages/album/AlbumOrderPage.jsx'));

function DeferredAlbumPage({ Page, step, preview }) {
  return <Suspense fallback={<div role="status">사진첩 화면을 불러오는 중이에요.</div>}><Page step={step} preview={preview} /></Suspense>;
}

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
      { path: '/home/stories', element: <StoryListPage /> },
      { path: '/home/stories/:storyId', element: <StoryDetailPage /> },
      { path: '/home/stories/:storyId/watch', element: <StoryWatchPage /> },
      { path: '/home/books/:bookId', element: <ShowcaseBookPage /> },
      { path: '/home/recommendations/:recoId', element: <RecommendationPage /> },
      { path: '/home/guides/:guideId', element: <SeasonGuidePage /> },
      { path: '/home/notifications', element: <NotificationsPage /> },
      { path: '/home/search', element: <SearchPage /> },
      { path: '/cart', element: <CartPage /> },
      { path: '/product/:type', element: <ProductPage /> },
      { path: '/album/login', element: <AlbumLoginPage /> }, // 사진첩용 로그인·가입 (앱 공통 로그인이 생기기 전까지)
      { path: '/join/:token', element: <AlbumJoinPage /> }, // 가족 초대 주소(로그인 없이 사진 올리기)
      { path: '/qr/:mediaId', element: <DeferredAlbumPage Page={AlbumQrPlayPage} /> }, // 사진첩 목소리·동영상 QR (로그인 없이)
      { path: '/album/start', element: <AlbumStartPage /> },
      { path: '/album/tutorial', element: <AlbumTutorialPage /> },
      { path: '/album/method', element: <AlbumMethodPage /> },
      { path: '/album/collect', element: <AlbumCollectPage /> },
      { path: '/album/recurring', element: <AlbumRecurringPage /> },
      { path: '/album/upload', element: <AlbumUploadPage /> },
      { path: '/album/mail', element: <AlbumMailPage /> },
      { path: '/album/mail/request', element: <AlbumMailPage step="request" /> },
      { path: '/album/mail/review', element: <AlbumMailPage step="review" /> },
      { path: '/album/mail/done', element: <AlbumMailPage step="done" /> },
      { path: '/album/shared', element: <AlbumSharedPage /> },
      { path: '/album/shared/status', element: <AlbumSharedPage status /> },
      { path: '/album/duplicates', element: <AlbumDuplicatesPage /> },
      { path: '/album/photos', element: <AlbumPhotosPage /> },
      { path: '/album/story', element: <Navigate to="/album/content" replace /> },
      { path: '/album/questions', element: <Navigate to="/album/voice" replace /> }, // 예전 주소: 질문은 녹음 화면으로 합쳐졌다
      { path: '/album/voice/select', element: <AlbumVoiceSelectPage /> },
      { path: '/album/voice', element: <AlbumVoicePage /> },
      { path: '/album/voice/text', element: <AlbumVoiceTextPage /> },
      { path: '/album/content', element: <AlbumContentPage /> },
      { path: '/album/qr', element: <DeferredAlbumPage Page={AlbumQrPage} /> },
      { path: '/album/qr/preview', element: <DeferredAlbumPage Page={AlbumQrPage} preview /> },
      { path: '/album/video-qr', element: <DeferredAlbumPage Page={AlbumVideoQrPage} /> },
      { path: '/album/video-qr/video', element: <DeferredAlbumPage Page={AlbumVideoQrPage} step="video" /> },
      { path: '/album/video-qr/preview', element: <DeferredAlbumPage Page={AlbumVideoQrPage} step="preview" /> },
      { path: '/album/restore', element: <DeferredAlbumPage Page={AlbumRestorePage} /> },
      { path: '/album/restore/select', element: <DeferredAlbumPage Page={AlbumRestorePage} step="select" /> },
      { path: '/album/restore/options', element: <DeferredAlbumPage Page={AlbumRestorePage} step="options" /> },
      { path: '/album/restore/examples', element: <DeferredAlbumPage Page={AlbumRestorePage} step="examples" /> },
      { path: '/album/restore/review', element: <DeferredAlbumPage Page={AlbumRestorePage} step="review" /> },
      { path: '/album/restore/progress', element: <Navigate to="/album/restore/examples" replace /> },
      { path: '/album/restore/results', element: <Navigate to="/album/restore/review" replace /> },
      { path: '/album/restore/compare', element: <Navigate to="/album/restore/examples" replace /> },
      { path: '/album/restore/done', element: <DeferredAlbumPage Page={AlbumRestorePage} step="done" /> },
      { path: '/album/design/spec', element: <DeferredAlbumPage Page={AlbumDesignPage} step="spec" /> },
      { path: '/album/design/preview', element: <DeferredAlbumPage Page={AlbumDesignPage} step="preview" /> },
      { path: '/album/design/pages', element: <DeferredAlbumPage Page={AlbumDesignPage} step="pages" /> },
      { path: '/album/design/edit', element: <DeferredAlbumPage Page={AlbumDesignPage} step="edit" /> },
      { path: '/album/design/cover', element: <DeferredAlbumPage Page={AlbumDesignPage} step="cover" /> },
      { path: '/album/design/done', element: <DeferredAlbumPage Page={AlbumDesignPage} step="done" /> },
      { path: '/album/order/estimate', element: <DeferredAlbumPage Page={AlbumOrderPage} step="estimate" /> },
      { path: '/album/order/final', element: <DeferredAlbumPage Page={AlbumOrderPage} step="final" /> },
      { path: '/album/order/form', element: <DeferredAlbumPage Page={AlbumOrderPage} step="form" /> },
      { path: '/album/order/review', element: <DeferredAlbumPage Page={AlbumOrderPage} step="review" /> },
      { path: '/album/order/done', element: <DeferredAlbumPage Page={AlbumOrderPage} step="done" /> },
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
      recipeRoutes, // 레시피북 제작 플로우 (/recipe/*)
      { path: '/anniversary', element: <AnniversaryPage /> },
      { path: '/my', element: <MyPage /> },
      { path: '/my/login', element: <LoginPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);


