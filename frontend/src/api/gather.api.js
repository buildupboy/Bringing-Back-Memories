import { client } from './client.js';

// 가족 공동 수집 (노션 G-01 ~ G-04)
export const gatherKeys = {
  all: ['gather'],
  summary: (projectId) => [...gatherKeys.all, 'summary', projectId],
  duplicates: (projectId) => [...gatherKeys.all, 'duplicates', projectId],
  join: (token) => [...gatherKeys.all, 'join', token],
};

// ── 주문자용 (로그인) ──
export function fetchGatherSummary(projectId) {
  return client.get(`/gather/${projectId}`);
}

export function createInviteLink(projectId, expireDays) {
  return client.post(`/gather/${projectId}/invite`, { expireDays });
}

export function revokeInviteLink(projectId, token) {
  return client.delete(`/gather/${projectId}/invite/${token}`);
}

export function fetchDuplicates(projectId) {
  return client.get(`/gather/${projectId}/duplicates`);
}

export function splitDuplicate(projectId, groupId) {
  return client.post(`/gather/${projectId}/duplicates/${groupId}/split`);
}

// ── 가족용 (비로그인 · 초대 토큰 + 기기별 guest key) ──
const guestHeader = (guestKey) => ({ headers: { 'X-Guest-Key': guestKey } });

export function fetchJoinInfo(token, guestKey) {
  return client.get(`/gather/join/${token}`, guestHeader(guestKey));
}

// body: { guestKey, uploaderName, clientId, width, height, takenAt, hash, thumbDataUrl }
export function uploadFamilyPhoto(token, body) {
  return client.post(`/gather/${token}/photos`, body, { timeout: 30_000 });
}

export function deleteFamilyPhoto(token, photoId, guestKey) {
  return client.delete(`/gather/${token}/photos/${photoId}`, guestHeader(guestKey));
}
