// 상품 종류 · 받는 방식 · 가격 (만들기 → 결제 연결용)
//
// 상품 이름이 두 벌이다:
//   - DB(통합본) · API: photobook / recipebook / letterbook / keyring
//   - 내 기록 내부(시연 데이터 · 단계 템플릿 · 화면 라벨): photo-album / recipe-book / letter-book / nfc-keyring
//   API 로 들어오고 DB 에 저장할 때는 DB 이름, 내 기록 안쪽에서는 내부 이름을 쓴다. 바꾸는 곳은 아래 두 함수뿐.

export const PRODUCT_TYPE = Object.freeze({
  photobook: 'photo-album',
  recipebook: 'recipe-book',
  letterbook: 'letter-book',
  integratedbook: 'integrated-book',
  keyring: 'nfc-keyring',
});

const DB_PRODUCT_TYPE = Object.freeze(Object.fromEntries(Object.entries(PRODUCT_TYPE).map(([db, app]) => [app, db])));

export const toAppProductType = (dbType) => PRODUCT_TYPE[dbType] ?? dbType;
export const toDbProductType = (appType) => DB_PRODUCT_TYPE[appType] ?? appType;

// order_items.delivery_type 과 같은 값
export const DELIVERY_TYPES = ['print', 'digital', 'print_digital'];
export const DELIVERY_LABEL = Object.freeze({ print: '실물', digital: '디지털', print_digital: '실물 + 디지털' });
// 키링은 실물만
export const PRINT_ONLY_PRODUCTS = ['keyring'];

export const ORDER_LIMITS = Object.freeze({ QUANTITY_MAX: 50, TITLE_MAX: 40 });

// DB product_options 를 못 읽을 때(시연 모드) 쓰는 값 — 2026-11-28 RE DB 의 product_options 와 같게 맞췄다.
//   실제 가격은 DB(product_options)가 정한다. 여기는 시연용 사본이다.
export const FALLBACK_PRODUCT_OPTIONS = [
  ...['photobook', 'recipebook', 'letterbook', 'integratedbook', 'keyring'].flatMap((type) => {
    const base = { photobook: 34900, recipebook: 29000, letterbook: 32000, integratedbook: 34900, keyring: 19000 }[type];
    const rows = [
      { product_type: type, kind: 'base', code: 'base', price_delta: base, discount_rate: null },
      { product_type: type, kind: 'gift_wrap', code: 'gift_wrap', price_delta: 3000, discount_rate: null },
      { product_type: type, kind: 'extra_copy', code: 'extra_copy', price_delta: 0, discount_rate: 0.2 },
    ];
    if (type === 'keyring') return rows;
    const albumRows = !['photobook', 'integratedbook'].includes(type) ? [] : [
      { product_type: type, kind: 'page', code: 'extra_page', label: '추가 페이지', price_delta: 800, included_qty: 20, discount_rate: null },
      { product_type: type, kind: 'paper', code: 'matte', label: '무광', price_delta: 0, included_qty: 0, discount_rate: null },
      { product_type: type, kind: 'paper', code: 'gloss', label: '반광', price_delta: 0, included_qty: 0, discount_rate: null },
      { product_type: type, kind: 'paper', code: 'cream', label: '텍스처', price_delta: 4000, included_qty: 0, discount_rate: null },
      { product_type: type, kind: 'restore', code: 'extra_restore', label: 'AI 복원', price_delta: 2000, included_qty: 5, discount_rate: null },
      { product_type: type, kind: 'expert_restore', code: 'expert_restore', label: '전문가 복원', price_delta: 5000, included_qty: 0, discount_rate: null },
      { product_type: type, kind: 'restore_retry', code: 'restore_retry', label: 'AI 복원 재생성', price_delta: 1000, included_qty: 0, discount_rate: null },
      { product_type: type, kind: 'voice_qr', code: 'extra_voice_qr', label: '목소리 QR', price_delta: 500, included_qty: 5, discount_rate: null },
      { product_type: type, kind: 'video_qr', code: 'extra_video_qr', label: '동영상 QR', price_delta: 1500, included_qty: 0, discount_rate: null },
    ];
    return [
      ...rows,
      ...albumRows,
      { product_type: type, kind: 'cover', code: 'hard', label: '하드커버', price_delta: 0, discount_rate: null },
      { product_type: type, kind: 'cover', code: 'soft', label: '소프트커버', price_delta: -4000, discount_rate: null },
      { product_type: type, kind: 'cover', code: 'cloth', label: '린넨', price_delta: 6000, discount_rate: null },
      { product_type: type, kind: 'digital', code: 'digital', price_delta: 5000, discount_rate: null },
    ];
  }),
];
