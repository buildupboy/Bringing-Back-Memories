// 홈 파트 API — 전부 /api/v1/home 아래.
// 새 기능은 이 파일 → home.controller → home.service → <테이블>.repository 흐름을 그대로 따라 한다.
//   optionalAuth : 비로그인도 되지만, 로그인하면 내 데이터가 섞인다
//   requireAuth  : 로그인해야 한다 (req.user.id 만 신뢰)
import { Router } from 'express';
import * as homeController from '../controllers/home.controller.js';
import { optionalAuth } from '../middlewares/optionalAuth.js';
import { requireAuth } from '../middlewares/requireAuth.js';

const router = Router();

// GET /api/v1/home/summary — 로그인 없이 볼 수 있는 홈 요약 (예시 API)
router.get('/summary', homeController.getSummary);

// H-01 홈 메인 — 상태(A·B·C·D)와 섹션을 한 번에
router.get('/', optionalAuth, homeController.getHome);

// H-02 ~ H-05 다른 가족의 이야기 (:storyId 는 slug)
router.get('/stories', homeController.getStories);
router.get('/stories/:storyId', homeController.getStory);
router.post('/stories/:storyId/views', optionalAuth, homeController.postStoryView);
router.post('/stories/:storyId/like', requireAuth, homeController.likeStory);
router.delete('/stories/:storyId/like', requireAuth, homeController.unlikeStory);
router.get('/showcase-books/:bookId', homeController.getShowcaseBook);

// H-07 질문 시트
router.get('/prompts/:promptId', homeController.getPrompt);

// H-06 추천 상세 · 관심 없음
router.get('/recommendations/:recoId', requireAuth, homeController.getRecommendation);
router.post('/recommendations/:recoId/dismiss', requireAuth, homeController.dismissRecommendation);

// H-08 시기 제안 · 체크리스트 저장
router.get('/season-guides/:guideId', optionalAuth, homeController.getSeasonGuide);
router.put('/season-guides/:guideId/progress', requireAuth, homeController.saveSeasonGuideProgress);

// H-09 알림
router.get('/notifications', requireAuth, homeController.getNotifications);
// 상단 종 배지 — 비로그인이면 0 (홈 상단은 로그인 전에도 그려진다)
router.get('/notifications/unread-count', optionalAuth, homeController.getUnreadCount);
router.patch('/notifications/:notificationId/read', requireAuth, homeController.markNotificationRead);
router.post('/notifications/read-all', requireAuth, homeController.markAllNotificationsRead);

// H-10 검색 · 최근 검색어
router.get('/search', optionalAuth, homeController.search);
router.get('/search/recent', requireAuth, homeController.getRecentSearches);

export default router;
