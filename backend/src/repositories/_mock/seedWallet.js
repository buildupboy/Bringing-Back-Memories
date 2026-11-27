// 지갑 시연 데이터 — 결제 수단 · 자동 결제 설정 · 쿠폰 · 적립금 원장.
// 금액 · 쿠폰명은 시안의 예시값을 따른다 (회의 확정 후 교체). 카드 번호는 어디에도 없다.
import { randomBytes } from 'node:crypto';
import { AUTO_PAY, POINT_RULES } from '../../constants/wallet.js';

const DAY = 24 * 60 * 60 * 1000;
const at = (days) => new Date(Date.now() + days * DAY).toISOString();
const mockBillingKey = () => `mock_bk_${randomBytes(12).toString('hex')}`;

export function seedWallet(db, userId) {
  // ── 결제 수단 (Y-09) — 빌링키 + PG 가 알려준 표시 정보만 ──
  db.insert('payment_methods', {
    user_id: userId,
    provider: 'card',
    billing_key: mockBillingKey(),
    display_name: '신한카드',
    last4: '4821',
    card_type: '개인',
    expiry: '09/28',
    is_default: true,
    created_at: at(-200),
  });
  db.insert('payment_methods', {
    user_id: userId,
    provider: 'kakaopay',
    billing_key: mockBillingKey(),
    display_name: '카카오페이',
    last4: null,
    card_type: null,
    expiry: null,
    is_default: false,
    created_at: at(-120),
  });
  db.insert('payment_methods', {
    user_id: userId,
    provider: 'tosspay',
    billing_key: mockBillingKey(),
    display_name: '토스페이',
    last4: null,
    card_type: null,
    expiry: null,
    is_default: false,
    created_at: at(-60),
  });

  db.insert('wallet_settings', {
    user_id: userId,
    auto_pay_enabled: true,
    auto_pay_limit: AUTO_PAY.DEFAULT_LIMIT,
    point_expiry_notice: true,
  });

  // ── 쿠폰 (Y-10) ──
  const coupon = (row) =>
    db.insert('user_coupons', { user_id: userId, code: null, used_at: null, used_for: null, ...row });
  coupon({
    name: '가족 초대 감사 쿠폰',
    discount_type: 'amount',
    discount_value: 10000,
    max_discount: null,
    min_order_amount: 30000,
    scope: 'all',
    reason: '초대한 가족이 사진 10장 이상을 올렸어요',
    issued_at: at(-9),
    expires_at: at(5),
  });
  coupon({
    name: '첫 기록 만들기',
    discount_type: 'percent',
    discount_value: 15,
    max_discount: 10000,
    min_order_amount: 0,
    scope: 'first_order',
    reason: '회원가입',
    issued_at: at(-200),
    expires_at: at(97),
  });
  coupon({
    name: '개정판 전용',
    discount_type: 'percent',
    discount_value: 20,
    max_discount: 10000,
    min_order_amount: 0,
    scope: 'revision',
    reason: '책장의 책이 1년이 됐어요',
    issued_at: at(-3),
    expires_at: at(128),
  });
  coupon({
    name: '추석 감사 쿠폰',
    discount_type: 'amount',
    discount_value: 2000,
    max_discount: null,
    min_order_amount: 10000,
    scope: 'all',
    reason: '시즌 이벤트',
    issued_at: at(-70),
    expires_at: at(-40),
  });
  coupon({
    name: '후기 감사 쿠폰',
    discount_type: 'amount',
    discount_value: 1000,
    max_discount: null,
    min_order_amount: 0,
    scope: 'all',
    reason: '완성 후기 작성',
    issued_at: at(-110),
    expires_at: at(20),
    used_at: at(-26),
    used_for: '엄마 생신 엽서',
  });

  // ── 적립금 원장 (Y-11) — 먼저 소멸되는 적립부터 차감 ──
  const lots = [];
  const earn = (amount, reason, sourceLabel, days) => {
    const row = db.insert('point_ledger', {
      user_id: userId,
      type: 'earn',
      amount,
      remaining: amount,
      reason,
      source_label: sourceLabel,
      created_at: at(days),
      expires_at: at(days + POINT_RULES.EXPIRE_DAYS),
    });
    lots.push(row);
  };
  const use = (amount, reason, sourceLabel, days) => {
    db.insert('point_ledger', { user_id: userId, type: 'use', amount, reason, source_label: sourceLabel, created_at: at(days) });
    let left = amount;
    for (const lot of lots.sort((a, b) => a.expires_at.localeCompare(b.expires_at))) {
      if (left <= 0) break;
      const take = Math.min(lot.remaining, left);
      lot.remaining -= take;
      left -= take;
      db.update('point_ledger', lot.id, { remaining: lot.remaining });
    }
  };

  earn(5000, '회원가입 축하', null, -330);
  earn(1170, '재구매 3%', '엄마 아빠의 젊은 날', -200);
  earn(500, '완성 후기', '그해 여름의 편지', -120);
  use(3000, '결제에 사용', '엄마 생신 엽서', -26);
  earn(1000, '누나가 사진 31장을 올렸어요', '외할머니의 봄날', -5);
  earn(1000, '이모가 사진 24장을 올렸어요', '외할머니의 봄날', -5);
  earn(1000, '아빠가 사진 21장을 올렸어요', '외할머니의 봄날', -4);
  earn(500, '완성 후기', '할머니 손맛 노트', -21);
}
