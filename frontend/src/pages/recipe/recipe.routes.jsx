// 레시피북 제작 플로우 라우트. 공용 routes.jsx 에는 이 파일을 가져다 쓰는 한 줄만 둔다.
import { QrPlayPage } from './QrPlayPage.jsx';
import { VideoRecordPage } from './VideoRecordPage.jsx';
import { StudioDetailsPage, StudioDonePage, StudioIntroPage, StudioPayPage, StudioSchedulePage } from './StudioPages.jsx';
import { StoryVoicePage } from './StoryVoicePage.jsx';
import { Navigate } from 'react-router-dom';
import AddMethodPage, { CollectPage } from './AddMethodPage.jsx';
import { BookAllPages, BookEditPage, BookPreviewPage, BookSpecPage } from './BookPages.jsx';
import { MemoCapturePage, MemoComparePage, MemoLayoutPage } from './MemoPages.jsx';
import { ConfirmPage, DeliveryPage, PayPage, PrintStatusPage, SharePage, ViewerPage } from './OrderPages.jsx';
import RecipeEditPage from './RecipeEditPage.jsx';
import { HighlightPage, QrNewPage, QrPage, RecipeListPage, RecipeReadPage, VoiceClipPage } from './QrAndListPages.jsx';
import RecipeGatherPage from './RecipeGatherPage.jsx';
import RecipeLayout from './RecipeLayout.jsx';
import { ProcessingPage, ResultPage } from './ResultPages.jsx';
import { AddSourcePage, DonePage, PhotosPage, StoryEditPage, StoryQuestionsPage, StoryStartPage } from './StoryPages.jsx';
import TutorialPage from './TutorialPage.jsx';
import { VideoGuidePage, VideoOrganizePage, VideoSegmentsPage } from './VideoPages.jsx';
import { VoicePage, VoiceResultPage, WritePage } from './WriteAndVoicePages.jsx';

export const recipeRoutes = {
  path: '/recipe',
  element: <RecipeLayout />,
  children: [
    { index: true, element: <Navigate to="list" replace /> },
    { path: 'tutorial', element: <TutorialPage /> },
    { path: 'new', element: <AddMethodPage /> },
    { path: 'collect', element: <CollectPage /> },
    { path: 'gather', element: <RecipeGatherPage /> },
    { path: 'gather/status', element: <RecipeGatherPage status /> },
    { path: 'video/guide', element: <VideoGuidePage /> },
    { path: 'video/record', element: <VideoRecordPage /> },
    { path: 'video/organize', element: <VideoOrganizePage /> },
    { path: 'video/segments', element: <VideoSegmentsPage /> },
    { path: 'processing', element: <ProcessingPage /> },
    { path: 'result', element: <ResultPage /> },
    { path: 'memo/capture', element: <MemoCapturePage /> },
    { path: 'memo/compare', element: <MemoComparePage /> },
    { path: 'memo/layout', element: <MemoLayoutPage /> },
    { path: 'write', element: <WritePage /> },
    { path: 'voice', element: <VoicePage /> },
    { path: 'voice/result', element: <VoiceResultPage /> },
    { path: 'done', element: <DonePage /> },
    { path: 'add-source', element: <AddSourcePage /> },
    { path: 'story', element: <StoryStartPage /> },
    { path: 'story/edit', element: <StoryEditPage /> },
    { path: 'story/questions', element: <StoryQuestionsPage /> },
    { path: 'story/voice', element: <StoryVoicePage /> },
    { path: 'studio', element: <StudioIntroPage /> },
    { path: 'studio/schedule', element: <StudioSchedulePage /> },
    { path: 'studio/details', element: <StudioDetailsPage /> },
    { path: 'studio/pay', element: <StudioPayPage /> },
    { path: 'studio/done', element: <StudioDonePage /> },
    { path: 'photos', element: <PhotosPage /> },
    { path: 'qr', element: <QrPage /> },
    { path: 'qr/new', element: <QrNewPage /> },
    { path: 'qr/highlight', element: <HighlightPage /> },
    { path: 'qr/voice', element: <VoiceClipPage /> },
    { path: 'qr/play/:qrId', element: <QrPlayPage /> },
    { path: 'list', element: <RecipeListPage /> },
    { path: 'list/:recipeKey', element: <RecipeReadPage /> },
    { path: 'list/:recipeKey/edit', element: <RecipeEditPage /> },
    { path: 'book/spec', element: <BookSpecPage /> },
    { path: 'book/preview', element: <BookPreviewPage /> },
    { path: 'book/pages', element: <BookAllPages /> },
    { path: 'book/edit', element: <BookEditPage /> },
    { path: 'order/delivery', element: <DeliveryPage /> },
    { path: 'order/confirm', element: <ConfirmPage /> },
    { path: 'order/pay', element: <PayPage /> },
    { path: 'order/status', element: <PrintStatusPage /> },
    { path: 'order/share', element: <SharePage /> },
    { path: 'viewer', element: <ViewerPage /> },
  ],
};
