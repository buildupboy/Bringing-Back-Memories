// ★ 공용 파일 — 본인 라우트 줄만 추가하고 남의 줄은 건드리지 마라.
// ＋만들기 는 라우트가 아니다. AppLayout 의 바텀시트(pages/create/CreateSheet.jsx)다.
import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout.jsx';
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
import AlbumVoiceTextPage from './pages/album/AlbumVoiceTextPage.jsx';
import AlbumContentPage from './pages/album/AlbumContentPage.jsx';
import LetterBook, { DigitalBook } from './pages/memories/LetterBook.jsx';
import LetterInvitePage from './pages/memories/LetterInvitePage.jsx';
import NfcMaker, { MemoryPlayback } from './pages/memories/NfcMaker.jsx';
import IntegratedBookMaker from './pages/book/IntegratedBookMaker.jsx';
import BookQrPlayback from './pages/book/BookQrPlayback.jsx';

import AnniversaryPage from './pages/anniversary/AnniversaryPage.jsx';
import CheckoutCompletePage from './pages/checkout/CheckoutCompletePage.jsx';
import CheckoutLayout from './pages/checkout/CheckoutLayout.jsx';
import CheckoutPage from './pages/checkout/CheckoutPage.jsx';
import DuplicatesPage from './pages/gather/DuplicatesPage.jsx';
import CartPage from './pages/cart/CartPage.jsx';
import GatherPage from './pages/gather/GatherPage.jsx';
import InvitePage from './pages/gather/InvitePage.jsx';
import JoinUploadPage from './pages/gather/JoinUploadPage.jsx';
import RecipeJoinPage from './pages/recipe/RecipeJoinPage.jsx';
import HomePage from './pages/home/HomePage.jsx';
import AddressesPage from './pages/my/AddressesPage.jsx';
import AnniversariesPage from './pages/my/AnniversariesPage.jsx';
import FamilyPage from './pages/my/FamilyPage.jsx';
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
import MyNotificationsPage from './pages/my/NotificationsPage.jsx'; // 홈 알림함(pages/home)과 이름이 겹쳐 My 를 붙였다
import ProfileCompletePage from './pages/my/ProfileCompletePage.jsx';
import ProfilePage from './pages/my/ProfilePage.jsx';
import InquiriesPage from './pages/my/InquiriesPage.jsx';
import InquiryDetailPage from './pages/my/InquiryDetailPage.jsx';
import InquiryPage from './pages/my/InquiryPage.jsx';
import OrdersPage from './pages/my/OrdersPage.jsx';
import ReceiptPage from './pages/my/ReceiptPage.jsx';
import SignupPage from './pages/my/SignupPage.jsx';
import StoragePage from './pages/my/StoragePage.jsx';
import SupportPage from './pages/my/SupportPage.jsx';
import WalletPage from './pages/my/WalletPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import ProductPage from './pages/product/ProductPage.jsx';
import InProgressPage from './pages/records/InProgressPage.jsx';
import IntakePage from './pages/records/IntakePage.jsx';
import ProjectDetailPage from './pages/records/ProjectDetailPage.jsx';
import ProofPage from './pages/records/ProofPage.jsx';
import ProofRevisionPage from './pages/records/ProofRevisionPage.jsx';
import RecordsLayout from './pages/records/RecordsLayout.jsx';
import ReorderPage from './pages/records/ReorderPage.jsx';
import RestoredPhotosPage from './pages/records/RestoredPhotosPage.jsx';
import ShelfPage from './pages/records/ShelfPage.jsx';
import VaultPage from './pages/records/VaultPage.jsx';
import VoicesPage from './pages/records/VoicesPage.jsx';
import ViewerPage from './pages/records/ViewerPage.jsx';
import { recipeRoutes } from './pages/recipe/recipe.routes.jsx';
import Labs from './pages/labs/Labs.jsx';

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
  { path: '/make/book', element: <IntegratedBookMaker /> },
  { path: '/book-qr/:token', element: <BookQrPlayback /> }, // 책 속 사진·영상 QR (로그인 없이)
  { path: '/make/letter-book', element: <LetterBook /> },
  { path: '/letter-invite/:token', element: <LetterInvitePage /> },
  { path: '/make/nfc-keyring', element: <NfcMaker /> },
  { path: '/digital-book/:id', element: <DigitalBook /> },
  { path: '/memory/:token', element: <MemoryPlayback /> },
  // 가족 업로드(G-03) — 앱 설치 · 로그인 없이 쓰는 모바일 웹. 하단 탭 없이 단독 화면.
  { path: '/gather/join/:token', element: <JoinUploadPage /> },
  // 레시피 함께 모으기 초대 주소 — 로그인 없이 영상 · 녹음 · 메모 사진 올리기
  { path: '/recipe-join/:token', element: <RecipeJoinPage /> },
  // 결제(굿즈픽 C-01 · C-05) — 하단 탭 없이 결제 버튼만. 주문서는 각 화면(예: N-09 다시 만들기)이 만든다.
  {
    element: <CheckoutLayout />,
    children: [
      { path: '/checkout/:orderId', element: <CheckoutPage /> },
      { path: '/checkout/:orderId/complete', element: <CheckoutCompletePage /> },
    ],
  },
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
      { path: '/album/login', element: <Navigate to="/my/login" replace /> }, // 예전 사진첩 로그인 주소: 마이 로그인으로 통일
      { path: '/join/:token', element: <AlbumJoinPage /> }, // 가족 초대 주소(로그인 없이 사진 올리기)
      { path: '/qr/:mediaId', element: <DeferredAlbumPage Page={AlbumQrPlayPage} /> }, // 사진첩 목소리·동영상 QR (로그인 없이)
      { path: '/album/start', element: <Navigate to="/album/method" replace /> },
      { path: '/album/tutorial', element: <Navigate to="/album/method" replace /> },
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
      { path: '/album/restore/progress', element: <DeferredAlbumPage Page={AlbumRestorePage} step="progress" /> },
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
      { path: '/album/order/form', element: <Navigate to="/album/order/estimate" replace /> }, // 예전 신청 화면: 배송·결제는 장바구니에서 한다
      { path: '/album/order/review', element: <Navigate to="/album/order/estimate" replace /> },
      { path: '/album/order/done', element: <Navigate to="/album/order/estimate" replace /> },
      { path: '/album/order/final', element: <DeferredAlbumPage Page={AlbumOrderPage} step="final" /> },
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
          { path: 'shelf/photos', element: <RestoredPhotosPage /> }, //      N-08
          { path: 'shelf/vault', element: <VaultPage /> }, //               N-06 가족 공동 보관함
          { path: 'shelf/voices', element: <VoicesPage /> }, //             N-06 목소리 모음
          { path: ':projectId', element: <ProjectDetailPage /> }, //        N-02
          { path: ':projectId/proof', element: <ProofPage /> }, //          N-03
          { path: ':projectId/proof/revise', element: <ProofRevisionPage /> }, // N-04
          { path: ':projectId/intake', element: <IntakePage /> }, //        N-05
          { path: ':projectId/viewer', element: <ViewerPage /> }, //        N-07
          { path: ':projectId/reorder', element: <ReorderPage /> }, //      N-09
        ],
      },
      { path: '/gather/:projectId', element: <GatherPage /> }, //            G-01
      { path: '/gather/:projectId/invite', element: <InvitePage /> }, //     G-02
      { path: '/gather/:projectId/duplicates', element: <DuplicatesPage /> }, // G-04
      recipeRoutes, // 레시피북 제작 플로우 (/recipe/*)
      { path: '/anniversary', element: <AnniversaryPage /> },
      { path: '/my', element: <MyPage /> }, //                               Y-01
      { path: '/labs', element: <Labs /> },
      { path: '/my/family', element: <FamilyPage /> }, //                    Y-02
      { path: '/my/anniversaries', element: <AnniversariesPage /> }, //      Y-03
      { path: '/my/storage', element: <StoragePage /> }, //                  Y-04
      { path: '/my/notifications', element: <MyNotificationsPage /> }, //      Y-05
      { path: '/my/support', element: <SupportPage /> }, //                  Y-07
      { path: '/my/support/inquiry', element: <InquiryPage /> }, //          Y-07 1:1 문의하기 (?orderId= · ?projectId=)
      { path: '/my/support/inquiries', element: <InquiriesPage /> }, //      Y-07 내 문의
      { path: '/my/support/inquiries/:inquiryId', element: <InquiryDetailPage /> },
      { path: '/my/orders', element: <OrdersPage /> }, //                    Y-06 주문 내역
      { path: '/my/orders/:orderId', element: <ReceiptPage /> }, //          Y-06 영수증
      { path: '/my/addresses', element: <AddressesPage /> }, //              배송지 관리 (결제 화면 배송지 선택과 같은 목록)
      { path: '/my/wallet', element: <WalletPage /> }, //                    Y-09 ~ Y-11 (?tab=payment|coupon|point)
      { path: '/my/login', element: <LoginPage /> }, //                      Y-08 로그인
      { path: '/my/signup', element: <SignupPage /> }, //                    Y-08 회원가입 (기본 정보 · 약관)
      { path: '/my/signup/complete', element: <ProfileCompletePage /> }, //  Y-08 소셜 첫 로그인 기본 정보
      { path: '/my/profile', element: <ProfilePage /> }, //                  내 정보
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);


