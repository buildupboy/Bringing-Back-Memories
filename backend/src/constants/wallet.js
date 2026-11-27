// 지갑 (결제 수단 · 쿠폰 · 적립금) 상수 — 노션/시안 「지갑 화면 시안 › 팀 결정이 필요한 사항」 기준.
// ★ 표시는 시안에 「제안값」으로 적힌 값이다. 회의에서 확정되면 여기만 바꾼다.

export const PAYMENT_PROVIDERS = Object.freeze({
  card: { label: '카드' },
  kakaopay: { label: '카카오페이' },
  tosspay: { label: '토스페이' },
});

// 기념일 자동 배달 결제 (Y-09)
export const AUTO_PAY = Object.freeze({
  DEFAULT_LIMIT: 50000, //               ★ 자동 결제 기본 한도
  LIMIT_OPTIONS: [10000, 30000, 50000, 100000],
  MIN_LIMIT: 1000,
  MAX_LIMIT: 500000,
  PROPOSAL_DAYS_BEFORE: 10, //           D-10 에 제안을 보낸다 (엽서 제작 7일 역산)
});

// 쿠폰 (Y-10)
export const COUPON_RULES = Object.freeze({
  EXPIRING_SOON_DAYS: 7, //              만료 임박: 테두리 · 날짜를 붉게 + 맨 위로
  FAMILY_UPLOAD_THRESHOLD: 10, //        초대받은 가족이 사진 10장 이상 올리면 가족 초대 쿠폰 발급
});

// 쿠폰 번호로 등록할 수 있는 쿠폰 (운영자가 발행하는 코드). TODO(운영): coupon_campaigns 테이블로
export const COUPON_CATALOG = Object.freeze({
  'RE-WELCOME': {
    name: '처음 오신 분 감사 쿠폰',
    discount_type: 'amount',
    discount_value: 3000,
    max_discount: null,
    min_order_amount: 10000,
    scope: 'all',
    valid_days: 30,
    reason: '쿠폰 번호 등록',
  },
  'RE-REVISION20': {
    name: '개정판 전용',
    discount_type: 'percent',
    discount_value: 20,
    max_discount: 10000,
    min_order_amount: 0,
    scope: 'revision',
    valid_days: 60,
    reason: '쿠폰 번호 등록',
  },
});

export const COUPON_SCOPE_LABEL = Object.freeze({
  all: '전 상품',
  first_order: '첫 주문만',
  revision: '이미 만든 기록의 개정판에만',
});

// 적립금 (Y-11)
export const POINT_RULES = Object.freeze({
  EXPIRE_DAYS: 365, //                   ★ 적립일로부터 1년
  NOTICE_DAYS_BEFORE: 30, //             소멸 30일 전 알림 (기본 켜짐)
  EARN: [
    { key: 'review', label: '완성 후기', amount: 500 }, //            ★
    { key: 'family_upload', label: '가족이 사진 올리면', amount: 1000 }, // ★
    { key: 'reorder', label: '재구매', rate: 0.03 }, //               ★
  ],
  HISTORY_PAGE_SIZE: 10,
});

// 「지금 쓸 수 있는 곳」에 쓰는 기념일 엽서 가격 (노션 A-01 기준, 기념일 제안 파트와 맞출 것)
export const ANNIVERSARY_POSTCARD_PRICE = 3900;
