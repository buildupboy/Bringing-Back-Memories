import { client } from './client.js';
import * as mock from './mocks/home.mock.js';

// 백엔드 홈 API 가 준비되기 전까지는 목업을 쓴다.
// 실제 API 로 붙일 때는 frontend/.env 에 VITE_HOME_MOCK=false 를 넣는다.
const USE_MOCK = import.meta.env.VITE_HOME_MOCK !== 'false';

// react-query 키는 도메인별로 여기서 관리한다. 컴포넌트에서 문자열 배열을 직접 쓰지 마라.
export const homeKeys = {
  all: ['home'],
  home: (state) => [...homeKeys.all, 'main', state ?? 'auto'],
  stories: (category) => [...homeKeys.all, 'stories', category ?? 'all'],
  story: (id) => [...homeKeys.all, 'story', id],
  showcaseBook: (id) => [...homeKeys.all, 'showcase-book', id],
  prompt: (id) => [...homeKeys.all, 'prompt', id],
  recommendation: (id) => [...homeKeys.all, 'recommendation', id],
  seasonGuide: (id) => [...homeKeys.all, 'season-guide', id],
  notifications: (type) => [...homeKeys.all, 'notifications', type ?? 'all'],
  unreadCount: () => [...homeKeys.all, 'notifications', 'unread-count'],
  search: (q, scope) => [...homeKeys.all, 'search', q, scope],
  recentSearches: () => [...homeKeys.all, 'search', 'recent'],
};

// GET /api/v1/home — previewState(A·B·C·D)는 목업에서 상태를 골라 보기 위한 개발용 값
export function fetchHome(previewState) {
  if (USE_MOCK) return mock.getHome(previewState);
  return client.get('/home');
}

// GET /api/v1/stories?category=
export function fetchStories(category) {
  if (USE_MOCK) return mock.getStories(category);
  return client.get('/stories', { params: { category } });
}

// GET /api/v1/stories/:id
export function fetchStory(id) {
  if (USE_MOCK) return mock.getStory(id);
  return client.get(`/stories/${id}`);
}

// POST /api/v1/stories/:id/views
export function postStoryView(id, body) {
  if (USE_MOCK) return Promise.resolve(null);
  return client.post(`/stories/${id}/views`, body);
}

// POST · DELETE /api/v1/stories/:id/like
export function setStoryLike(id, liked) {
  if (USE_MOCK) return Promise.resolve({ liked });
  return liked ? client.post(`/stories/${id}/like`) : client.delete(`/stories/${id}/like`);
}

// GET /api/v1/showcase-books/:id
export function fetchShowcaseBook(id) {
  if (USE_MOCK) return mock.getShowcaseBook(id);
  return client.get(`/showcase-books/${id}`);
}

// GET /api/v1/prompts/:id
export function fetchPrompt(id) {
  if (USE_MOCK) return mock.getPrompt(id);
  return client.get(`/prompts/${id}`);
}

// GET /api/v1/recommendations/:id
export function fetchRecommendation(id) {
  if (USE_MOCK) return mock.getRecommendation(id);
  return client.get(`/recommendations/${id}`);
}

// POST /api/v1/recommendations/:id/dismiss
export function dismissRecommendation(id) {
  if (USE_MOCK) return Promise.resolve(null);
  return client.post(`/recommendations/${id}/dismiss`);
}

// GET /api/v1/season-guides/:id
export function fetchSeasonGuide(id) {
  if (USE_MOCK) return mock.getSeasonGuide(id);
  return client.get(`/season-guides/${id}`);
}

// PUT /api/v1/season-guides/:id/progress
export function saveSeasonGuideProgress(id, checkedItems) {
  if (USE_MOCK) return Promise.resolve(null);
  return client.put(`/season-guides/${id}/progress`, { checkedItems });
}

// GET /api/v1/notifications?type=
export function fetchNotifications(type) {
  if (USE_MOCK) return mock.getNotifications(type);
  return client.get('/notifications', { params: { type } });
}

// GET /api/v1/notifications/unread-count
export function fetchUnreadCount() {
  if (USE_MOCK) return mock.getUnreadCount();
  return client.get('/notifications/unread-count');
}

// PATCH /api/v1/notifications/:id/read
export function markNotificationRead(id) {
  if (USE_MOCK) return mock.markNotificationRead(id);
  return client.patch(`/notifications/${id}/read`);
}

// POST /api/v1/notifications/read-all
export function markAllNotificationsRead() {
  if (USE_MOCK) return mock.markAllNotificationsRead();
  return client.post('/notifications/read-all');
}

// GET /api/v1/search?q=&scope=
export function fetchSearch(q, scope) {
  if (USE_MOCK) return mock.search(q, scope);
  return client.get('/search', { params: { q, scope } });
}

// GET /api/v1/search/recent
export function fetchRecentSearches() {
  if (USE_MOCK) return mock.getRecentSearches();
  return client.get('/search/recent');
}
