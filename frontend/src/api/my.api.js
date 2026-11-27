import { client } from './client.js';

// MY (노션 Y-01 ~ Y-05)
export const myKeys = {
  all: ['my'],
  me: () => [...myKeys.all, 'me'],
  family: () => [...myKeys.all, 'family'],
  anniversaries: () => [...myKeys.all, 'anniversaries'],
  storage: () => [...myKeys.all, 'storage'],
  notifications: () => [...myKeys.all, 'notifications'],
  addresses: () => [...myKeys.all, 'addresses'],
};

export function fetchMe() {
  return client.get('/my/me');
}

// 우리 가족 — 등록한 인물은 사진 정보 입력의 태그 후보가 된다 (제작 파트도 fetchFamily 를 쓴다)
export function fetchFamily() {
  return client.get('/my/family');
}

export function addFamilyMember(body) {
  return client.post('/my/family', body);
}

export function updateFamilyMember(id, body) {
  return client.patch(`/my/family/${id}`, body);
}

// tags: 'keep' (태그를 글자로 남김) | 'remove' (태그 지움)
export function deleteFamilyMember(id, tags) {
  return client.delete(`/my/family/${id}`, { params: { tags } });
}

// 기념일 — 홈의 D-day 배너도 fetchAnniversaries 를 쓴다
export function fetchAnniversaries() {
  return client.get('/my/anniversaries');
}

export function addAnniversary(body) {
  return client.post('/my/anniversaries', body);
}

export function updateAnniversary(id, body) {
  return client.patch(`/my/anniversaries/${id}`, body);
}

export function deleteAnniversary(id) {
  return client.delete(`/my/anniversaries/${id}`);
}

// 내 자료 관리
export function fetchStorage() {
  return client.get('/my/storage');
}

export function updateStorage(body) {
  return client.patch('/my/storage', body);
}

export function requestDataDeletion() {
  return client.post('/my/storage/deletion-request');
}

export function cancelDataDeletion() {
  return client.delete('/my/storage/deletion-request');
}

export function requestDataExport() {
  return client.post('/my/storage/export');
}

// 알림 설정
export function fetchNotifications() {
  return client.get('/my/notifications');
}

export function updateNotifications(body) {
  return client.patch('/my/notifications', body);
}

// [시연 전용] 내 데이터를 시드 상태로 되돌린다
export function resetDemoData() {
  return client.post('/my/_demo/reset');
}

// 내 정보 수정 { name?, phone?, marketingAgreed? }
export function updateMe(body) {
  return client.patch('/my/me', body);
}

// 첫 기본 정보 + 약관 동의 (소셜 첫 로그인 · 기본 정보가 없는 계정) { name, phone, agreements }
export function completeProfile(body) {
  return client.put('/my/me/profile', body);
}

// 배송지 관리 — 결제 화면의 배송지 선택도 같은 목록을 쓴다
export function fetchAddresses() {
  return client.get('/my/addresses');
}

// { label, name, phone, address, addressDetail, memo, isDefault }
export function addAddress(body) {
  return client.post('/my/addresses', body);
}

export function updateAddress(id, body) {
  return client.patch(`/my/addresses/${id}`, body);
}

export function setDefaultAddress(id) {
  return client.patch(`/my/addresses/${id}/default`);
}

export function deleteAddress(id) {
  return client.delete(`/my/addresses/${id}`);
}
