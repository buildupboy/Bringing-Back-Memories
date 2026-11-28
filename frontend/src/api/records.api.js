import { client } from './client.js';

// 내 기록 — 진행 중 · 주문 추적 · 시안 · 원본 인수 · 책장 (노션 4. 내 기록, My › 6. API 목록)
//   /projects 의 「제작 시작(생성)」 쪽 함수는 project.api.js(제작 파트)에 둔다.
export const recordKeys = {
  all: ['records'],
  projects: (scope) => [...recordKeys.all, 'projects', scope],
  project: (id) => [...recordKeys.all, 'project', id],
  proof: (id) => [...recordKeys.all, 'proof', id],
  intake: (id) => [...recordKeys.all, 'intake', id],
  shelf: () => [...recordKeys.all, 'shelf'],
  viewer: (id) => [...recordKeys.all, 'viewer', id],
  restoredPhotos: () => [...recordKeys.all, 'restored-photos'],
  reorder: (id) => [...recordKeys.all, 'reorder', id],
  vault: () => [...recordKeys.all, 'vault'],
  voices: () => [...recordKeys.all, 'voices'],
};

// GET /projects?scope=in_progress|shelf|all → { items, todos, counts }
export function fetchProjects(scope = 'in_progress') {
  return client.get('/projects', { params: { scope } });
}

export function fetchProject(projectId) {
  return client.get(`/projects/${projectId}`);
}

export function fetchIntake(projectId) {
  return client.get(`/projects/${projectId}/intake`);
}

// 시안
export function fetchProof(projectId) {
  return client.get(`/projects/${projectId}/proof`);
}

export function approveProof(projectId) {
  return client.post(`/projects/${projectId}/proof/approve`);
}

export function cancelProofApproval(projectId) {
  return client.post(`/projects/${projectId}/proof/cancel-approval`);
}

// body: { pages: number[], chips: string[], message, acceptExtraFee? }
export function requestProofRevision(projectId, body) {
  return client.post(`/projects/${projectId}/proof/revisions`, body);
}

// [시연 전용] 운영자 재작업 완료 흉내
export function demoRedeliverProof(projectId) {
  return client.post(`/projects/${projectId}/proof/_demo/redeliver`);
}

// 책장
export function fetchShelf() {
  return client.get('/shelf');
}

export function fetchViewer(projectId) {
  return client.get(`/shelf/${projectId}/viewer`);
}

export function fetchRestoredPhotos() {
  return client.get('/shelf/photos');
}

export function fetchReorderOptions(projectId) {
  return client.get(`/shelf/${projectId}/reorder`);
}

// body: { type: 'extra_copy'|'to_physical'|'revision', quantity, recipient: { name, phone, address } }
export function reorderBook(projectId, body) {
  return client.post(`/shelf/${projectId}/reorder`, body);
}

// [시연 전용] 운영자 대신 제작 단계 하나 진행 (개발 서버에만 있다)
export function demoAdvanceProject(projectId) {
  return client.post(`/projects/${projectId}/_demo/advance`);
}

// N-06 가족 공동 보관함 → { members, books, photos: { total, recent }, suggestions, expireDayOptions }
export function fetchVault() {
  return client.get('/shelf/vault');
}

// 완성된 책에 가족 사진을 더 받을 링크 { projectId, expireDays } → { token, path, expiresAt }
export function createVaultInvite(body) {
  return client.post('/shelf/vault/invite', body);
}

// N-06 목소리 모음 → { count, totalSec, voices: [{ id, title, durationSec, speaker, transcript, bookTitle, pageNo, viewerTo, url }] }
export function fetchVoices() {
  return client.get('/shelf/voices');
}

// 레시피 R-06 계량 확인을 모두 승인 → 「계량 확인」 단계 완료 (레시피 화면에서 부른다)
export function completeMeasureCheck(projectId) {
  return client.post(`/projects/${projectId}/measure-check/complete`);
}
