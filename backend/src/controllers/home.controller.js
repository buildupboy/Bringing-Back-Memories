// controller: req 에서 값을 꺼내 service 를 부르고 ok() 로 응답한다. 그 이상 하지 않는다.
// try/catch 금지 — Express 5 가 async 에러를 자동으로 errorHandler 로 넘긴다.
import * as homeService from '../services/home.service.js';
import * as notificationService from '../services/notification.service.js';
import * as storyService from '../services/story.service.js';
import { ok } from '../utils/response.js';

export async function getSummary(req, res) {
  const summary = await homeService.getSummary();
  res.json(ok(summary));
}

// H-01 홈 메인
export async function getHome(req, res) {
  res.json(ok(await homeService.getHome(req.user)));
}

// H-02 ~ H-05 다른 가족의 이야기
export async function getStories(req, res) {
  res.json(ok(await storyService.getStories(req.query.category)));
}

export async function getStory(req, res) {
  res.json(ok(await storyService.getStory(req.params.storyId)));
}

export async function postStoryView(req, res) {
  res.json(ok(await storyService.recordView(req.user, req.params.storyId, req.body ?? {})));
}

export async function likeStory(req, res) {
  res.json(ok(await storyService.setLike(req.user, req.params.storyId, true)));
}

export async function unlikeStory(req, res) {
  res.json(ok(await storyService.setLike(req.user, req.params.storyId, false)));
}

export async function getShowcaseBook(req, res) {
  res.json(ok(await storyService.getShowcaseBook(req.params.bookId)));
}

// H-07 질문 시트
export async function getPrompt(req, res) {
  res.json(ok(await homeService.getPrompt(req.params.promptId)));
}

// H-06 추천
export async function getRecommendation(req, res) {
  res.json(ok(await homeService.getRecommendation(req.user, req.params.recoId)));
}

export async function dismissRecommendation(req, res) {
  res.json(ok(await homeService.dismissRecommendation(req.user, req.params.recoId)));
}

// H-08 시기 제안
export async function getSeasonGuide(req, res) {
  res.json(ok(await homeService.getSeasonGuide(req.user, req.params.guideId)));
}

export async function saveSeasonGuideProgress(req, res) {
  res.json(ok(await homeService.saveSeasonGuideProgress(req.user, req.params.guideId, req.body?.checkedItems)));
}

// H-09 알림
export async function getNotifications(req, res) {
  res.json(ok(await notificationService.getNotifications(req.user, req.query.type)));
}

export async function getUnreadCount(req, res) {
  res.json(ok(await notificationService.getUnreadCount(req.user)));
}

export async function markNotificationRead(req, res) {
  res.json(ok(await notificationService.markRead(req.user, req.params.notificationId)));
}

export async function markAllNotificationsRead(req, res) {
  res.json(ok(await notificationService.markAllRead(req.user)));
}

// H-10 검색
export async function search(req, res) {
  res.json(ok(await homeService.search(req.user, req.query.q, req.query.scope)));
}

export async function getRecentSearches(req, res) {
  res.json(ok(await homeService.getRecentSearches(req.user)));
}
