// ★ 공용 파일 — 본인 라우트 줄만 추가하고 남의 줄은 건드리지 마라.
// ＋만들기 는 라우트가 아니다. AppLayout 의 바텀시트(pages/create/CreateSheet.jsx)다.
import { createBrowserRouter } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout.jsx';

import AnniversaryPage from './pages/anniversary/AnniversaryPage.jsx';
import CheckoutCompletePage from './pages/checkout/CheckoutCompletePage.jsx';
import CheckoutLayout from './pages/checkout/CheckoutLayout.jsx';
import CheckoutPage from './pages/checkout/CheckoutPage.jsx';
import DuplicatesPage from './pages/gather/DuplicatesPage.jsx';
import GatherPage from './pages/gather/GatherPage.jsx';
import InvitePage from './pages/gather/InvitePage.jsx';
import JoinUploadPage from './pages/gather/JoinUploadPage.jsx';
import HomePage from './pages/home/HomePage.jsx';
import AddressesPage from './pages/my/AddressesPage.jsx';
import AnniversariesPage from './pages/my/AnniversariesPage.jsx';
import FamilyPage from './pages/my/FamilyPage.jsx';
import LoginPage from './pages/my/LoginPage.jsx';
import MyPage from './pages/my/MyPage.jsx';
import NotificationsPage from './pages/my/NotificationsPage.jsx';
import ProfileCompletePage from './pages/my/ProfileCompletePage.jsx';
import ProfilePage from './pages/my/ProfilePage.jsx';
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
import ViewerPage from './pages/records/ViewerPage.jsx';

export const router = createBrowserRouter([
  // 가족 업로드(G-03) — 앱 설치 · 로그인 없이 쓰는 모바일 웹. 하단 탭 없이 단독 화면.
  { path: '/join/:token', element: <JoinUploadPage /> },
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
          { path: 'shelf/photos', element: <RestoredPhotosPage /> }, //      N-08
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
      { path: '/anniversary', element: <AnniversaryPage /> },
      { path: '/my', element: <MyPage /> }, //                               Y-01
      { path: '/my/family', element: <FamilyPage /> }, //                    Y-02
      { path: '/my/anniversaries', element: <AnniversariesPage /> }, //      Y-03
      { path: '/my/storage', element: <StoragePage /> }, //                  Y-04
      { path: '/my/notifications', element: <NotificationsPage /> }, //      Y-05
      { path: '/my/support', element: <SupportPage /> }, //                  Y-07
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
