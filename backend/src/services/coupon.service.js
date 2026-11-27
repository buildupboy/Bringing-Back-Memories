// 지갑 · 쿠폰 (Y-10) — 받은 쿠폰을 쓰게 만들고, 가족 초대와 재구매로 되돌리는 화면
//   할인 금액 계산은 전부 여기(서버)에서 한다. 프론트는 계산된 값을 보여주기만 한다.
import { REORDER_PRICE } from '../constants/records.js';
import { ANNIVERSARY_POSTCARD_PRICE, COUPON_CATALOG, COUPON_RULES, COUPON_SCOPE_LABEL } from '../constants/wallet.js';
import * as projectRepository from '../repositories/project.repository.js';
import * as userCouponRepository from '../repositories/userCoupon.repository.js';
import { AppError } from '../utils/AppError.js';
import { addDays, daysUntil } from '../utils/dates.js';
import { oneOf, str } from '../utils/validate.js';
import { listAnniversaries } from './my.service.js';

const statusOf = (c, now = Date.now()) =>
  c.used_at ? 'used' : new Date(c.expires_at).getTime() <= now ? 'expired' : 'available';

function conditionText(c) {
  const parts = [];
  if (c.min_order_amount > 0) parts.push(`${(c.min_order_amount / 10000).toLocaleString('ko-KR')}만원 이상`);
  if (c.discount_type === 'percent' && c.max_discount) {
    parts.push(`최대 ${(c.max_discount / 10000).toLocaleString('ko-KR')}만원`);
  }
  parts.push(COUPON_SCOPE_LABEL[c.scope] ?? '전 상품');
  return parts.join(' · ');
}

function toCoupon(c) {
  const status = statusOf(c);
  const daysLeft = daysUntil(c.expires_at);
  return {
    id: c.id,
    name: c.name,
    discountType: c.discount_type, // amount | percent
    discountValue: c.discount_value,
    maxDiscount: c.max_discount,
    minOrderAmount: c.min_order_amount,
    scope: c.scope,
    conditionText: conditionText(c),
    reason: c.reason,
    issuedAt: c.issued_at,
    expiresAt: c.expires_at,
    daysLeft,
    expiringSoon: status === 'available' && daysLeft <= COUPON_RULES.EXPIRING_SOON_DAYS,
    status,
    usedAt: c.used_at,
    usedFor: c.used_for,
  };
}

// 쿠폰 하나를 주문 하나에 쓸 수 있는지 + 할인액. 10원 단위 버림.
//   reason: 못 쓰면 화면에 그대로 보여줄 사유 (굿즈픽 C-02 「사용 불가 사유」)
export function evaluateCoupon(coupon, { price, kind, isFirstOrder }) {
  const status = statusOf(coupon);
  if (status === 'used') return { discount: 0, reason: '이미 사용한 쿠폰이에요' };
  if (status === 'expired') return { discount: 0, reason: '기간이 지났어요' };
  if (price < coupon.min_order_amount) {
    return { discount: 0, reason: `${coupon.min_order_amount.toLocaleString('ko-KR')}원 이상 주문할 때 쓸 수 있어요` };
  }
  if (coupon.scope === 'first_order' && !isFirstOrder) return { discount: 0, reason: '첫 주문에만 쓸 수 있어요' };
  if (coupon.scope === 'revision' && kind !== 'revision') return { discount: 0, reason: '개정판 주문에만 쓸 수 있어요' };
  let amount =
    coupon.discount_type === 'amount' ? coupon.discount_value : Math.floor((price * coupon.discount_value) / 100);
  if (coupon.max_discount) amount = Math.min(amount, coupon.max_discount);
  amount = Math.floor(Math.min(amount, price) / 10) * 10;
  return amount > 0 ? { discount: amount, reason: null } : { discount: 0, reason: '이 주문에는 할인되지 않아요' };
}

export const discountFor = (coupon, ctx) => evaluateCoupon(coupon, ctx).discount;

// 결제 화면 쿠폰 시트 — 보유 쿠폰(만료 · 사용 제외) 전부 + 쓸 수 있는지 · 할인액 · 최대 할인 표시
export async function couponOptions(userId, ctx) {
  const rows = (await userCouponRepository.findAllByUser(userId)).filter((c) => statusOf(c) === 'available');
  const items = rows.map((c) => {
    const { discount, reason } = evaluateCoupon(c, ctx);
    return { ...toCoupon(c), discount, usable: discount > 0, unusableReason: reason };
  });
  const best = items.filter((c) => c.usable).sort((a, b) => b.discount - a.discount)[0];
  return items
    .map((c) => ({ ...c, isBest: Boolean(best) && c.id === best.id }))
    .sort((a, b) => Number(b.usable) - Number(a.usable) || b.discount - a.discount || a.expiresAt.localeCompare(b.expiresAt));
}

export async function findOwnedCoupon(userId, couponId) {
  const coupon = await userCouponRepository.findById(couponId);
  if (!coupon || coupon.user_id !== userId) {
    throw new AppError(404, 'COUPON_NOT_FOUND', '쿠폰을 찾을 수 없어요.');
  }
  return coupon;
}

// 결제가 끝난 뒤에만 부른다
export async function markCouponUsed(couponId, usedFor) {
  return userCouponRepository.update(couponId, { used_at: new Date().toISOString(), used_for: usedFor });
}

// 「지금 쓸 수 있는 곳」 — 보유 쿠폰으로 지금 결제할 수 있는 제안(A-01)과 다시 만들기(N-09)
async function usablePlaces(userId, coupons) {
  const projects = await projectRepository.findAllByOwner(userId);
  const isFirstOrder = !projects.some((p) => p.order_no);
  const places = [];

  const upcoming = (await listAnniversaries(userId)).find((a) => a.dday !== null && a.dday >= 0 && a.dday <= 60);
  if (upcoming) {
    places.push({
      key: `anniversary-${upcoming.id}`,
      kind: 'anniversary',
      label: `${upcoming.name} 엽서`,
      price: ANNIVERSARY_POSTCARD_PRICE,
      to: '/anniversary',
    });
  }
  const book = projects
    .filter((p) => p.status === 'completed')
    .sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? ''))[0];
  if (book) {
    places.push({
      key: `extra-${book.id}`,
      kind: 'extra_copy',
      label: `${book.title} · 추가 1권`,
      price: REORDER_PRICE.extra_copy[book.product_type],
      to: `/records/${book.id}/reorder?type=extra_copy`,
    });
  }

  return places.map((place) => {
    let best = null;
    for (const c of coupons) {
      const discount = discountFor(c, { price: place.price, kind: place.kind, isFirstOrder });
      if (discount > 0 && (!best || discount > best.discount)) best = { couponId: c.id, couponName: c.name, discount };
    }
    return { ...place, bestCoupon: best, finalPrice: place.price - (best?.discount ?? 0) };
  });
}

// GET /me/coupons?status=available|used   (used = 사용함 · 만료)
export async function listCoupons(userId, query = {}) {
  const status = oneOf(query.status ?? 'available', 'status', ['available', 'used']);
  const all = (await userCouponRepository.findAllByUser(userId)).map((c) => ({ row: c, view: toCoupon(c) }));
  const available = all.filter((c) => c.view.status === 'available');
  const used = all.filter((c) => c.view.status !== 'available');

  const items =
    status === 'available'
      ? // 만료 임박을 맨 위로, 그다음 만료가 가까운 순
        available
          .map((c) => c.view)
          .sort((a, b) => Number(b.expiringSoon) - Number(a.expiringSoon) || a.expiresAt.localeCompare(b.expiresAt))
      : used.map((c) => c.view).sort((a, b) => (b.usedAt ?? b.expiresAt).localeCompare(a.usedAt ?? a.expiresAt));

  return {
    items,
    counts: { available: available.length, used: used.length },
    usablePlaces: status === 'available' ? await usablePlaces(userId, available.map((c) => c.row)) : [],
  };
}

// POST /me/coupons { code } — 쿠폰 번호 등록
export async function registerCoupon(userId, body = {}) {
  const code = str(body.code, '쿠폰 번호', { min: 4, max: 30 }).toUpperCase().replace(/\s+/g, '');
  const template = COUPON_CATALOG[code];
  if (!template) throw new AppError(404, 'COUPON_NOT_FOUND', '쿠폰 번호를 다시 확인해 주세요.');
  if (await userCouponRepository.findByUserAndCode(userId, code)) {
    throw new AppError(409, 'COUPON_ALREADY_REGISTERED', '이미 등록한 쿠폰이에요.');
  }
  const now = new Date().toISOString();
  const { valid_days: validDays, ...fields } = template;
  const created = await userCouponRepository.insert({
    user_id: userId,
    code,
    ...fields,
    issued_at: now,
    expires_at: addDays(now, validDays),
    used_at: null,
    used_for: null,
  });
  return toCoupon(created);
}
