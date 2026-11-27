// 지갑 목업 데이터 — VITE_WALLET_SOURCE=mock 일 때 api.js 가 서버 대신 이걸 쓴다.
// 응답 모양은 백엔드(/api/v1/me/*)와 같다. 금액 · 쿠폰명은 시안 예시값 (회의 확정 후 교체).
// 실제 운영에서는 금액 계산을 서버가 한다. 여기 계산은 화면 확인용 흉내일 뿐이다.

const DAY = 24 * 60 * 60 * 1000;
const at = (days) => new Date(Date.now() + days * DAY).toISOString();
const daysLeft = (iso) => Math.ceil((new Date(iso).getTime() - Date.now()) / DAY);
const delay = (ms = 250) => new Promise((r) => setTimeout(r, ms));

class MockError extends Error {
  constructor(code, message, status) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

const state = {
  methods: [
    { id: 'pm-1', provider: 'card', providerLabel: '카드', displayName: '신한카드', last4: '4821', cardType: '개인', expiry: '09/28', isDefault: true },
    { id: 'pm-2', provider: 'kakaopay', providerLabel: '카카오페이', displayName: '카카오페이', last4: null, cardType: null, expiry: null, isDefault: false },
    { id: 'pm-3', provider: 'tosspay', providerLabel: '토스페이', displayName: '토스페이', last4: null, cardType: null, expiry: null, isDefault: false },
  ],
  autoPay: { enabled: true, limitAmount: 50000 },
  autoPayRules: { limitOptions: [10000, 30000, 50000, 100000], minLimit: 1000, maxLimit: 500000, proposalDaysBefore: 10 },
  coupons: [
    { id: 'c-1', name: '가족 초대 감사 쿠폰', discountType: 'amount', discountValue: 10000, maxDiscount: null, minOrderAmount: 30000, scope: 'all', conditionText: '3만원 이상 · 전 상품', reason: '초대한 가족이 사진 10장 이상을 올렸어요', expiresAt: at(5), usedAt: null, usedFor: null },
    { id: 'c-2', name: '첫 기록 만들기', discountType: 'percent', discountValue: 15, maxDiscount: 10000, minOrderAmount: 0, scope: 'first_order', conditionText: '최대 1만원 · 첫 주문만', reason: '회원가입', expiresAt: at(97), usedAt: null, usedFor: null },
    { id: 'c-3', name: '개정판 전용', discountType: 'percent', discountValue: 20, maxDiscount: 10000, minOrderAmount: 0, scope: 'revision', conditionText: '최대 1만원 · 이미 만든 기록의 개정판에만', reason: '책장의 책이 1년이 됐어요', expiresAt: at(128), usedAt: null, usedFor: null },
    { id: 'c-4', name: '후기 감사 쿠폰', discountType: 'amount', discountValue: 1000, maxDiscount: null, minOrderAmount: 0, scope: 'all', conditionText: '전 상품', reason: '완성 후기 작성', expiresAt: at(20), usedAt: at(-26), usedFor: '엄마 생신 엽서' },
  ],
  couponCatalog: {
    'RE-WELCOME': { name: '처음 오신 분 감사 쿠폰', discountType: 'amount', discountValue: 3000, maxDiscount: null, minOrderAmount: 10000, scope: 'all', conditionText: '1만원 이상 · 전 상품', reason: '쿠폰 번호 등록', validDays: 30 },
  },
  usablePlaces: [
    { key: 'p-1', kind: 'anniversary', label: '엄마 생신 엽서', price: 3900, to: '/anniversary', bestCoupon: null, finalPrice: 3900 },
    { key: 'p-2', kind: 'extra_copy', label: '엄마 아빠의 35년 · 추가 1권', price: 29000, to: '/records/shelf', bestCoupon: null, finalPrice: 29000 },
  ],
  points: {
    balance: 12400,
    expiringAmount: 2000,
    expiringAt: at(38),
    notifyBeforeExpiry: true,
    noticeDaysBefore: 30,
    expireDays: 365,
    earnRules: [
      { key: 'review', label: '완성 후기', amount: 500 },
      { key: 'family_upload', label: '가족이 사진 올리면', amount: 1000 },
      { key: 'reorder', label: '재구매', rate: 0.03 },
    ],
  },
  history: [
    { id: 'h-1', type: 'earn', amount: 1000, reason: '엄마가 사진 12장을 올렸어요', sourceLabel: '외할머니의 봄날', createdAt: at(-5) },
    { id: 'h-2', type: 'earn', amount: 500, reason: '완성 후기', sourceLabel: '할머니 손맛 노트', createdAt: at(-21) },
    { id: 'h-3', type: 'use', amount: -3000, reason: '결제에 사용', sourceLabel: '엄마 생신 엽서', createdAt: at(-26) },
    { id: 'h-4', type: 'earn', amount: 870, reason: '재구매 3%', sourceLabel: '엄마 아빠의 젊은 날', createdAt: at(-60) },
    { id: 'h-5', type: 'earn', amount: 500, reason: '완성 후기', sourceLabel: '그해 여름의 편지', createdAt: at(-120) },
    { id: 'h-6', type: 'earn', amount: 12530, reason: '회원가입 축하', sourceLabel: null, createdAt: at(-327) },
  ],
};

const view = (c) => {
  const left = daysLeft(c.expiresAt);
  const status = c.usedAt ? 'used' : left <= 0 ? 'expired' : 'available';
  return { ...c, daysLeft: left, status, expiringSoon: status === 'available' && left <= 7 };
};
const clone = (v) => structuredClone(v);

export const mockWallet = {
  async listPaymentMethods() {
    await delay();
    return clone({ items: state.methods, autoPayEnabled: state.autoPay.enabled });
  },
  async addPaymentMethod({ provider, billingKey }) {
    await delay(500);
    if (!billingKey) throw new MockError('INVALID_BILLING_KEY', '결제 수단 등록 정보가 올바르지 않아요.', 400);
    if (provider !== 'card' && state.methods.some((m) => m.provider === provider)) {
      throw new MockError('PAYMENT_METHOD_DUPLICATE', '이미 연결된 결제 수단이에요.', 409);
    }
    const label = { card: '카드', kakaopay: '카카오페이', tosspay: '토스페이' }[provider];
    const method = {
      id: `pm-${Date.now()}`,
      provider,
      providerLabel: label,
      displayName: provider === 'card' ? '국민카드' : label,
      last4: provider === 'card' ? billingKey.slice(-4).replace(/\D/g, '0').padStart(4, '0') : null,
      cardType: provider === 'card' ? '개인' : null,
      expiry: provider === 'card' ? '12/29' : null,
      isDefault: state.methods.length === 0,
    };
    state.methods.push(method);
    return clone(method);
  },
  async setDefaultPaymentMethod(id) {
    await delay();
    state.methods.forEach((m) => (m.isDefault = m.id === id));
    state.methods.sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
    return this.listPaymentMethods();
  },
  async removePaymentMethod(id) {
    await delay();
    const wasDefault = state.methods.find((m) => m.id === id)?.isDefault;
    state.methods = state.methods.filter((m) => m.id !== id);
    if (wasDefault && state.methods[0]) state.methods[0].isDefault = true;
    if (state.methods.length === 0) state.autoPay.enabled = false;
    return this.listPaymentMethods();
  },
  async getAutoPay() {
    await delay();
    return clone({
      ...state.autoPay,
      ...state.autoPayRules,
      requiresConfirmation: true,
      defaultMethod: state.methods.find((m) => m.isDefault) ?? null,
    });
  },
  async updateAutoPay(body) {
    await delay();
    if (body.enabled && !state.methods.some((m) => m.isDefault)) {
      throw new MockError('PAYMENT_METHOD_REQUIRED', '결제 수단을 먼저 등록해 주세요.', 409);
    }
    Object.assign(state.autoPay, body);
    return this.getAutoPay();
  },
  async listCoupons(status) {
    await delay();
    const all = state.coupons.map(view);
    const available = all
      .filter((c) => c.status === 'available')
      .sort((a, b) => Number(b.expiringSoon) - Number(a.expiringSoon) || a.expiresAt.localeCompare(b.expiresAt));
    const used = all.filter((c) => c.status !== 'available');
    return clone({
      items: status === 'used' ? used : available,
      counts: { available: available.length, used: used.length },
      usablePlaces: status === 'used' ? [] : state.usablePlaces,
    });
  },
  async registerCoupon(code) {
    await delay(400);
    const key = String(code ?? '').trim().toUpperCase();
    const template = state.couponCatalog[key];
    if (!template) throw new MockError('COUPON_NOT_FOUND', '쿠폰 번호를 다시 확인해 주세요.', 404);
    if (state.coupons.some((c) => c.code === key)) {
      throw new MockError('COUPON_ALREADY_REGISTERED', '이미 등록한 쿠폰이에요.', 409);
    }
    const { validDays, ...fields } = template;
    const coupon = { id: `c-${Date.now()}`, code: key, ...fields, expiresAt: at(validDays), usedAt: null, usedFor: null };
    state.coupons.push(coupon);
    return clone(view(coupon));
  },
  async getPoints() {
    await delay();
    return clone({ ...state.points, expiringInDays: daysLeft(state.points.expiringAt) });
  },
  async updatePointSettings(body) {
    await delay();
    state.points.notifyBeforeExpiry = Boolean(body.notifyBeforeExpiry);
    return this.getPoints();
  },
  async getPointHistory(cursor) {
    await delay();
    const size = 4;
    const start = cursor ? Number(cursor) : 0;
    const items = state.history.slice(start, start + size);
    return clone({ items, nextCursor: start + size < state.history.length ? String(start + size) : null });
  },
};
