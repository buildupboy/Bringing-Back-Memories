// 개발용: 홈 상태(A~D) 미리보기. 알림 화면에서 고르고 홈이 읽는다. 실제 API 에서는 무시된다.
const KEY = 're.home.previewState';

export const PREVIEW_STATES = ['A', 'B', 'C', 'D'];

export function getPreviewState() {
  try {
    const v = localStorage.getItem(KEY);
    return PREVIEW_STATES.includes(v) ? v : undefined;
  } catch {
    return undefined;
  }
}

export function setPreviewState(state) {
  try {
    localStorage.setItem(KEY, state);
  } catch {
    // 저장이 막힌 환경이면 미리보기만 안 된다.
  }
}
