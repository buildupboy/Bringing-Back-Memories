import { client } from './client.js';

// POST /api/v1/photos/transcribe — 녹음 Blob → { text }  (로그인 필요)
export function transcribeRecording(blob) {
  return client.post('/photos/transcribe', blob, {
    headers: { 'Content-Type': blob.type || 'audio/webm' },
    timeout: 60_000,
  });
}

// POST /api/v1/photos/questions — 사진 정보 → { questions: string[] }  (로그인 필요)
export function createMemoryQuestions(info) {
  return client.post('/photos/questions', info, { timeout: 30_000 });
}

// ── 사진첩 저장 (로그인 필요) ─────────────────────────────────────────────────
// POST /api/v1/photos/albums — { title, albumType: 'once' | 'recurring', intakeType, restoreScope } → { project, memberId }
export function createAlbum(body) {
  return client.post('/photos/albums', body);
}

// DELETE /api/v1/photos/albums/:projectId — 작성 중인 사진첩과 올린 파일을 모두 삭제 (draft 상태만)
//   keepVaultPhotos: 초대 링크로 가족이 올린 사진은 공동 보관함에 남긴다
export function deleteAlbum(projectId, { keepVaultPhotos = false } = {}) {
  return client.delete(`/photos/albums/${projectId}`, { params: keepVaultPhotos ? { keepVaultPhotos: 'true' } : undefined });
}

// GET /api/v1/photos/albums — { albums: [{ id, title, status, albumType, photoCount, createdAt }] } (사진이 있는 내 사진첩, 최근 순)
export function fetchAlbums() {
  return client.get('/photos/albums');
}

// GET /api/v1/photos/albums/:projectId — { project, photos[] } (각 사진에 임시 열람 url 과 media[] 포함)
export function fetchAlbum(projectId) {
  return client.get(`/photos/albums/${projectId}`);
}

// POST /api/v1/photos/albums/:projectId/photos — 사진 파일 원본 업로드 → { photo }
export function uploadAlbumPhoto(projectId, file, { width, height } = {}) {
  return client.post(`/photos/albums/${projectId}/photos`, file, {
    headers: {
      'Content-Type': file.type,
      'x-file-name': encodeURIComponent(file.name),
      ...(width ? { 'x-width': width } : {}),
      ...(height ? { 'x-height': height } : {}),
    },
    timeout: 60_000,
  });
}

// PATCH /api/v1/photos/:photoId — { title, takenOn('YYYY-MM-DD'), place, people, selectionStatus, sortOrder }
export function updateAlbumPhoto(photoId, patch) {
  return client.patch(`/photos/${photoId}`, patch);
}

// POST /api/v1/photos/:photoId/media — kind: 'voice' | 'video'. 동영상은 사진당 1개(다시 올리면 교체)
export function uploadPhotoMedia(photoId, kind, file, { duration, questionKey } = {}) {
  return client.post(`/photos/${photoId}/media`, file, {
    headers: {
      'Content-Type': file.type,
      'x-media-kind': kind,
      'x-file-name': encodeURIComponent(file.name || `${kind}`),
      ...(duration != null ? { 'x-duration': duration } : {}),
      ...(questionKey ? { 'x-question-key': encodeURIComponent(questionKey) } : {}),
    },
    timeout: 120_000,
  });
}

// GET /api/v1/photos/play/:mediaId — 로그인 없이. QR 을 찍었을 때 → { kind, title, duration, url }
export async function fetchPlayMedia(mediaId) {
  return client.get(`/photos/play/${encodeURIComponent(mediaId)}`);
}

// DELETE /api/v1/photos/media/:mediaId
export function removePhotoMedia(mediaId) {
  return client.delete(`/photos/media/${mediaId}`);
}

// DELETE /api/v1/photos/:photoId — 사진과 연결된 파일·미디어를 함께 삭제
export function deleteAlbumPhoto(photoId) {
  return client.delete(`/photos/${photoId}`);
}

// POST /api/v1/photos/albums/:projectId/restore-requests — { photoIds: 서버 사진 id[], options: ['color'|'scratch'|'face'|'resolution'] }
// 복원 "요청"만 접수한다. 실제 복원과 전문가 검수는 제작 신청 이후에 진행된다.
export function requestAlbumRestore(projectId, body) {
  return client.post(`/photos/albums/${projectId}/restore-requests`, body);
}

// POST /api/v1/photos/albums/:projectId/restore — { photoIds: 서버 사진 id[], options } → { jobId, requested }
// 실제 AI 복원을 시작한다(비용 발생). 사진당 무료 3회, 넘으면 402 RESTORE_LIMIT_REACHED.
export function startAlbumRestore(projectId, body) {
  return client.post(`/photos/albums/${projectId}/restore`, body);
}

// GET /api/v1/photos/albums/:projectId/restore — { items: [{ photoId, status, restoredUrl, remainingAttempts, ... }], active }
export function fetchAlbumRestore(projectId) {
  return client.get(`/photos/albums/${projectId}/restore`);
}

// PUT /api/v1/photos/albums/:projectId/restore/expert — { expert: boolean } 복원한 사진에 전문가 복원도 신청할지
export function setAlbumExpertRestore(projectId, expert) {
  return client.put(`/photos/albums/${projectId}/restore/expert`, { expert });
}

// 앨범 구성(쪽수·용지·크기)을 서버에 저장한다. 장바구니·결제 금액의 쪽수·용지 추가 요금은 이 값으로 서버가 계산한다.
export function saveAlbumSpec(projectId, body) {
  return client.put(`/photos/albums/${projectId}/spec`, body);
}

// 화면에서 미리 보는 견적 { items: [{ key, label, detail, amount }], subtotal }. 청구 금액은 서버가 저장된 구성으로 다시 계산한다.
export function fetchAlbumEstimate(body) {
  return client.post('/photos/albums/estimate', body);
}

// ── 가족 초대 ────────────────────────────────────────────────────────────────
// POST /api/v1/photos/albums/:projectId/invites — 초대 주소 발급 (로그인 필요) → { token, expiresAt, maxPerPerson }
export function createAlbumInvite(projectId) {
  return client.post(`/photos/albums/${projectId}/invites`);
}

// GET /api/v1/photos/albums/:projectId/contributors — 참여자별 사진 수와 초대 주소 상태 (로그인 필요)
export function fetchAlbumContributors(projectId) {
  return client.get(`/photos/albums/${projectId}/contributors`);
}

// GET /api/v1/photos/join/:token — 로그인 없이 초대 확인 → { albumTitle, expiresAt, maxPerPerson }
export function fetchInviteInfo(token) {
  return client.get(`/photos/join/${encodeURIComponent(token)}`);
}

// POST /api/v1/photos/join/:token/photos — 로그인 없이 사진 올리기. 처음엔 guestName, 이어서 올릴 때는 memberId → { memberId, count, limit, remaining }
export function uploadGuestPhoto(token, file, { guestName, memberId, width, height } = {}) {
  return client.post(`/photos/join/${encodeURIComponent(token)}/photos`, file, {
    headers: {
      'Content-Type': file.type,
      'x-file-name': encodeURIComponent(file.name),
      ...(memberId ? { 'x-member-id': memberId } : { 'x-guest-name': encodeURIComponent(guestName || '') }),
      ...(width ? { 'x-width': width } : {}),
      ...(height ? { 'x-height': height } : {}),
    },
    timeout: 60_000,
  });
}
