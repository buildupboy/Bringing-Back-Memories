import { client } from './client.js';

// react-query 키는 도메인별로 여기서 관리한다. 컴포넌트에서 문자열 배열을 직접 쓰지 마라.
export const homeKeys = {
  all: ['home'],
  home: () => [...homeKeys.all, 'main'],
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

// GET /api/v1/home
export function fetchHome() {
  return client.get('/home');
}

// GET /api/v1/home/stories?category=
export function fetchStories(category) {
  return client.get('/home/stories', { params: { category } });
}

// GET /api/v1/home/stories/:id
export function fetchStory(id) {
  return client.get(`/home/stories/${id}`);
}

// POST /api/v1/home/stories/:id/views
export function postStoryView(id, body) {
  return client.post(`/home/stories/${id}/views`, body);
}

// POST · DELETE /api/v1/home/stories/:id/like
export function setStoryLike(id, liked) {
  return liked ? client.post(`/home/stories/${id}/like`) : client.delete(`/home/stories/${id}/like`);
}

// GET /api/v1/home/showcase-books/:id
export function fetchShowcaseBook(id) {
  return client.get(`/home/showcase-books/${id}`);
}

// GET /api/v1/home/prompts/:id
export function fetchPrompt(id) {
  return client.get(`/home/prompts/${id}`);
}

// GET /api/v1/home/recommendations/:id
export function fetchRecommendation(id) {
  return client.get(`/home/recommendations/${id}`);
}

// POST /api/v1/home/recommendations/:id/dismiss
export function dismissRecommendation(id) {
  return client.post(`/home/recommendations/${id}/dismiss`);
}

// GET /api/v1/home/season-guides/:id
export function fetchSeasonGuide(id) {
  return client.get(`/home/season-guides/${id}`);
}

// PUT /api/v1/home/season-guides/:id/progress
export function saveSeasonGuideProgress(id, checkedItems) {
  return client.put(`/home/season-guides/${id}/progress`, { checkedItems });
}

// GET /api/v1/home/notifications?type=
export function fetchNotifications(type) {
  return client.get('/home/notifications', { params: { type } });
}

// GET /api/v1/home/notifications/unread-count
export function fetchUnreadCount() {
  return client.get('/home/notifications/unread-count');
}

// PATCH /api/v1/home/notifications/:id/read
export function markNotificationRead(id) {
  return client.patch(`/home/notifications/${id}/read`);
}

// POST /api/v1/home/notifications/read-all
export function markAllNotificationsRead() {
  return client.post('/home/notifications/read-all');
}

// GET /api/v1/home/search?q=&scope=
export function fetchSearch(q, scope) {
  return client.get('/home/search', { params: { q, scope } });
}

// GET /api/v1/home/search/recent
export function fetchRecentSearches() {
  return client.get('/home/search/recent');
}
