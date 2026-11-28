// 내 기록 · MY 파트 공통 상수.
// 노션 「기능 정리 › 4. 내 기록, My」 기준. ★ 표시는 노션에 「제안값, 회의에서 확정 필요」로 적힌 값이다.

// 프로젝트 상태값 (노션 4. 프로젝트 하나의 정보 구조 › 상태값)
//   작성 중 → 자료 수집 중 → 제작 진행 → 확인 대기(고객) → 확정 → 인쇄 중 → 배송 중 → 완료
//                                      ↑            │
//                                      └ 수정 작업 중 ←┘          └→ 취소 / 환불
export const PROJECT_STATUS = Object.freeze({
  DRAFT: 'draft', //                작성 중
  COLLECTING: 'collecting', //      자료 수집 중
  PRODUCING: 'producing', //        제작 진행
  AWAITING_APPROVAL: 'awaiting_approval', // 확인 대기 (고객이 움직여야 풀리는 유일한 상태)
  REVISING: 'revising', //          수정 작업 중
  CONFIRMED: 'confirmed', //        확정 (1시간 안 취소 가능)
  PRINTING: 'printing', //          인쇄 중
  SHIPPING: 'shipping', //          배송 중
  COMPLETED: 'completed', //        완료 → 책장
  CANCELLED: 'cancelled', //        취소 / 환불
});

export const STATUS_LABEL = Object.freeze({
  draft: '작성 중',
  collecting: '자료 수집 중',
  producing: '제작 진행',
  awaiting_approval: '확인 대기',
  revising: '수정 작업 중',
  confirmed: '확정',
  printing: '인쇄 중',
  shipping: '배송 중',
  completed: '완료',
  cancelled: '취소',
});

// 진행 중 목록에 뜨는 상태 / 책장에 뜨는 상태
export const IN_PROGRESS_STATUSES = [
  'draft',
  'collecting',
  'producing',
  'awaiting_approval',
  'revising',
  'confirmed',
  'printing',
  'shipping',
];
export const SHELF_STATUSES = ['completed'];

export const PRODUCT_LABEL = Object.freeze({
  'photo-album': '사진첩 복원',
  'recipe-book': '레시피북',
  'letter-book': '서간집',
  'nfc-keyring': 'NFC 키링',
});

export const INTAKE_LABEL = Object.freeze({
  mobile: '모바일 접수형',
  pickup: '원본 수거형',
});

// 시안 규칙 (노션 N-03 › 수정 가능 기간)
export const PROOF_RULES = Object.freeze({
  FREE_REVISIONS: 2,
  RESPONSE_DAYS: 7, //          ★ 응답 기한: 시안 도착 후 7일
  AUTO_CONFIRM_DAYS: 10, //     ★ D+10 자동 확정
  REMINDER_DAYS: [3, 6, 7], //  D+3 · D+6 재알림, D+7 「3일 뒤 자동 확정됩니다」 예고
  CANCEL_WINDOW_MINUTES: 60, // ★ 확정 후 1시간 안에만 취소
  REVISION_EXTRA_FEE: 5000, //  ★ 무료 횟수 초과 시 추가 비용 (노션에 금액 없음 — 임시값)
  REVISION_DELAY_DAYS: 3, //    수정 요청 시 예상 도착일 재계산에 더하는 일수 (임시값)
});

export const REVISION_CHIPS = ['사진 교체', '문구 수정', '순서 변경', '사진 잘림'];

// 자료 보관 규칙 (노션 Y-04)
export const STORAGE_RULES = Object.freeze({
  RETENTION_DAYS: 90, //           원본 고해상도 파일 기본 90일 뒤 삭제
  NOTICE_DAYS: 30, //              「30일 뒤 원본이 삭제돼요」 안내 (노션 5. 예외 상황)
  DELETE_GRACE_DAYS: 7, //         ★ 삭제 요청 유예 기간 (실수 복구)
});

// 가족 초대 링크 (노션 G-02)
export const INVITE_RULES = Object.freeze({
  // 사진첩 파트(album.service)와 같은 규칙 — 어느 화면에서 만들든 같은 링크 · 같은 규칙
  DEFAULT_EXPIRE_DAYS: 7,
  EXPIRE_DAY_OPTIONS: [7],
  MAX_PER_PERSON: 50, // 한 사람이 올릴 수 있는 사진 수
});

// 가족 공동 보관함 (N-06, 노션 3차 발표 › 보관함은 내 기록의 공동 보관함으로)
export const VAULT_RULES = Object.freeze({
  REVISION_AFTER_MONTHS: 12, //   만든 지 1년이 지나면 개정판 제안
  REVISION_MIN_NEW_PHOTOS: 10, // ★ 또는 가족이 새로 올린 사진이 10장 이상이면
  CALENDAR_LEAD_DAYS: 120, //     ★ 명절 120일 전부터 미니 캘린더 제안
  // 명절 (양력 환산) — 해마다 갱신
  HOLIDAYS: [
    { name: '설', date: '2027-02-06' },
    { name: '추석', date: '2027-09-15' },
    { name: '설', date: '2028-01-26' },
  ],
});

// 저화질 경고 기준 (노션 5. 예외 상황 › 가족이 링크로 올린 사진이 저화질)
export const LOW_RES_PIXELS = 1200 * 900;

// 중복 판정: 8×8 평균 해시(64비트, 16진수 16자리)의 해밍 거리
export const DUPLICATE_HASH_DISTANCE = 6;

// 다시 만들기 가격 (노션 N-06 · N-09 · A-01 의 금액 기준)
export const REORDER_PRICE = Object.freeze({
  extra_copy: { 'photo-album': 29000, 'recipe-book': 25000, 'letter-book': 27000, 'nfc-keyring': 15000 },
  revision: { 'photo-album': 29000, 'recipe-book': 25000, 'letter-book': 27000, 'nfc-keyring': 15000 },
  physical: { 'photo-album': 39000, 'recipe-book': 29000, 'letter-book': 32000, 'nfc-keyring': 15000 },
});

export const REORDER_LABEL = Object.freeze({
  extra_copy: '추가 1권',
  to_physical: '실물로 바꾸기',
  revision: '개정판 만들기',
});

// 기념일 알림 시점 선택지 (노션 Y-03)
export const ANNIVERSARY_NOTIFY_OPTIONS = [30, 14, 7];

// ── 단계 템플릿 ─────────────────────────────────────────────
// 프로젝트가 만들어질 때 project_status_histories 에 복사되는 초기 단계 목록.
// 화면은 이 템플릿이 아니라 **복사된 이력 행**을 읽어 그린다. (노션 N-02 › 단계를 하드코딩하지 않는다)
//   needsCustomer: 고객 응답이 있어야 다음으로 넘어가는 단계 → 「지금 해야 할 일」 후보
//   action:        프론트가 어느 화면으로 보낼지 ('proof' = N-03 시안 확인, 'recipe_measure' = 레시피 파트)
const STEP = (key, label, days, extra = {}) => ({ key, label, days, needsCustomer: false, action: null, ...extra });

export const STEP_TEMPLATES = {
  'photo-album:pickup': [
    STEP('received', '접수 완료', 0),
    STEP('original_arrived', '원본 도착', 3),
    STEP('scan', '600dpi 스캔', 2),
    STEP('ai_restore', 'AI 복원', 3),
    STEP('expert_review', '전문가 검수', 4),
    STEP('proof', '시안 확인', 3, { needsCustomer: true, action: 'proof' }),
    STEP('print_ship', '인쇄 → 배송 · 원본 반환', 5),
  ],
  // 모바일 접수형은 원본 도착 · 스캔이 빠져 5단계
  'photo-album:mobile': [
    STEP('received', '접수 완료', 0),
    STEP('ai_restore', 'AI 복원', 2),
    STEP('expert_review', '전문가 검수', 4),
    STEP('proof', '시안 확인', 3, { needsCustomer: true, action: 'proof' }),
    STEP('print_ship', '인쇄 → 배송', 5),
  ],
  // 레시피북 — 레시피 파트 흐름과 같다 (recipe/mock.js PRINT_STEPS).
  //   계량 확인 · 책 편집 · 최종 확인(R-21)은 고객이 결제 전에 레시피 탭에서 끝낸다 → 결제 뒤에는 인쇄만 남는다.
  'recipe-book': [
    STEP('received', '주문 완료', 0),
    STEP('file_review', '인쇄 파일 검수', 1),
    STEP('print', '인쇄', 3),
    STEP('binding', '제본', 1),
    STEP('ship', '배송', 2),
  ],
  // [시연 데이터 전용] 주문 뒤 RE 가 편집하는 방식 — 노션 N-01 화면 예시(「할머니 김치 레시피북 · 계량 확인」)를 보여주려고 남긴다
  'recipe-book:assisted': [
    STEP('received', '접수 완료', 0),
    STEP('measure_check', '계량 확인', 2, { needsCustomer: true, action: 'recipe_measure' }),
    STEP('edit', '편집 · 디자인', 4),
    STEP('proof', '시안 확인', 3, { needsCustomer: true, action: 'proof' }),
    STEP('print', '인쇄', 3),
    STEP('ship', '배송', 2),
  ],
  'letter-book': [
    STEP('received', '접수 완료', 0),
    STEP('ai_cleanup', 'AI 정리 · 손편지 복원', 3),
    STEP('edit', '편집 · 디자인', 4),
    STEP('proof', '시안 확인', 3, { needsCustomer: true, action: 'proof' }),
    STEP('print_ship', '인쇄 → 배송', 5),
  ],
  'nfc-keyring': [
    STEP('received', '접수 완료', 0),
    STEP('content', '콘텐츠 등록 확인', 2),
    STEP('make', '키링 제작', 4),
    STEP('ship', '배송', 2),
  ],
  // 다시 만들기(추가 1권 · 실물 전환): 편집이 끝난 책이라 인쇄부터
  reprint: [
    STEP('received', '접수 완료', 0),
    STEP('print', '인쇄', 3),
    STEP('ship', '배송', 2),
  ],
};

export function stepTemplateFor(productType, intakeMethod) {
  return (
    STEP_TEMPLATES[`${productType}:${intakeMethod}`] ??
    STEP_TEMPLATES[productType] ??
    STEP_TEMPLATES['photo-album:mobile']
  );
}
