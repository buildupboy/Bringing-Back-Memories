// 주문 · 결제 규칙 — 굿즈픽(2차) C-01 ~ C-05 결제 화면 명세를 RE 에 맞게 옮겼다.
// ★ 는 제안값. 결제 파트 · 회의에서 확정되면 여기만 바꾼다.

export const ORDER_STATUS = Object.freeze({
  PENDING: 'pending_payment', // 주문서만 만들어짐 (결제 전)
  PAID: 'paid',
  EXPIRED: 'expired',
  CANCELED: 'canceled',
});

export const CHECKOUT_RULES = Object.freeze({
  SHIPPING_FEE: 3000, //               ★ 기본 배송비
  FREE_SHIPPING_MIN: 20000, //         ★ 이 금액 이상이면 무료 배송 (쿠폰 할인 전 상품 금액 기준)
  ORDER_EXPIRE_HOURS: 24, //           결제 안 한 주문서는 24시간 뒤 만료
  MEMO_MAX: 50,
  // 배송 요청사항 빠른 선택 (마지막은 「직접 입력」)
  MEMO_PRESETS: ['문 앞에 놓아 주세요', '경비실에 맡겨 주세요', '받기 전에 연락 주세요'],
});

export const ORDER_KIND = Object.freeze({
  REORDER: 'reorder', // N-09 다시 만들기 (추가 1권 · 실물 전환 · 개정판)
  CART: 'cart', // 홈 · 장바구니 「주문하기」 (시안을 확정한 책 여러 권)
  NEW_PRODUCT: 'new_product', // 만들기(사진첩 · 레시피북 · 서간집 · 키링) 마지막 「결제하기」
});
