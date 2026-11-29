// 주문 · 결제 — 굿즈픽(2차) C-01 결제 · C-02 쿠폰 선택 · C-05 결제 완료를 RE 에 맞게 옮겼다.
//
// 원칙
//   - 금액(상품 · 배송비 · 쿠폰 할인 · 적립금 · 최종 금액 · 적립 예정)은 전부 여기서 계산한다.
//     프론트는 quote 결과를 보여주기만 하고, 결제 요청 때 보낸 expectedTotal 이 서버 계산과 다르면 거절한다.
//   - 카드 번호는 받지 않는다. 저장된 결제 수단의 PG 빌링키로만 결제한다.
//   - 쿠폰 사용 · 적립금 차감 · 제작 시작은 PG 승인이 난 뒤에만 한다.
//
// TODO(결제 파트): orders · order_items · payments 테이블 소유는 결제 파트다 (노션 DB 통합본 7번).
//   Supabase 로 옮길 때 pay() 의 승인 이후 단계를 한 트랜잭션으로 묶고, 실패 시 PG 취소를 부른다.
import { CHECKOUT_RULES, ORDER_KIND, ORDER_STATUS } from '../constants/checkout.js';
import { POINT_RULES } from '../constants/wallet.js';
import { chargeBillingKey } from '../lib/pg.js';
import * as orderRepository from '../repositories/order.repository.js';
import * as paymentMethodRepository from '../repositories/paymentMethod.repository.js';
import * as projectRepository from '../repositories/project.repository.js';
import * as userProfileRepository from '../repositories/userProfile.repository.js';
import * as userRepository from '../repositories/user.repository.js';
import { AppError } from '../utils/AppError.js';
import { int } from '../utils/validate.js';
import { listAddresses, parseShipping, rememberIfFirst } from './address.service.js';
import * as couponService from './coupon.service.js';
import { notify } from './notification.service.js';
import { getOwnedMethod, methodLabel, toMethod } from './paymentMethod.service.js';
import * as pointService from './point.service.js';
import { createCartOrder, createProductOrder, fulfillCartOrder, fulfillProductOrder } from './productOrder.service.js';
import { fulfillReorder } from './shelf.service.js';

// POST /orders — 만들기 화면 「결제하기」 · POST /orders/from-cart — 장바구니 「주문하기」
export { createCartOrder, createProductOrder };

const FULFILL = {
  [ORDER_KIND.REORDER]: fulfillReorder,
  [ORDER_KIND.NEW_PRODUCT]: fulfillProductOrder,
  [ORDER_KIND.CART]: fulfillCartOrder,
};
const REORDER_RATE = POINT_RULES.EARN.find((r) => r.key === 'reorder')?.rate ?? 0;

const paying = new Set(); // 같은 주문 결제 버튼 연타 · 중복 요청 막기

async function getOwnedOrder(userId, orderId) {
  const order = await orderRepository.findById(orderId);
  if (!order || order.user_id !== userId) throw new AppError(404, 'ORDER_NOT_FOUND', '주문을 찾을 수 없어요.');
  return order;
}

// 결제할 수 있는 주문서인지 (만료는 조회할 때 따라잡는다)
async function getPayableOrder(userId, orderId) {
  const order = await getOwnedOrder(userId, orderId);
  if (order.status === ORDER_STATUS.PAID) throw new AppError(409, 'ORDER_ALREADY_PAID', '이미 결제한 주문이에요.');
  if (order.status === ORDER_STATUS.PENDING && new Date(order.expires_at).getTime() <= Date.now()) {
    await orderRepository.update(order.id, { status: ORDER_STATUS.EXPIRED });
    order.status = ORDER_STATUS.EXPIRED;
  }
  if (order.status !== ORDER_STATUS.PENDING) {
    throw new AppError(410, 'ORDER_EXPIRED', '주문서가 만료됐어요. 처음부터 다시 주문해 주세요.');
  }
  return order;
}

async function isFirstOrder(userId) {
  const [projects, orders] = await Promise.all([
    projectRepository.findAllByOwner(userId),
    orderRepository.findAllByUser(userId),
  ]);
  return !projects.some((p) => p.order_no) && !orders.some((o) => o.status === ORDER_STATUS.PAID);
}

const itemsAmountOf = (order) => order.items.reduce((sum, item) => sum + item.amount, 0);

async function couponContext(userId, order) {
  return { price: itemsAmountOf(order), kind: order.coupon_kind, isFirstOrder: await isFirstOrder(userId) };
}

// 결제 금액 계산 — 화면에 보이는 모든 숫자의 출처
async function computeQuote(userId, order, { couponId = null, pointsToUse = 0 } = {}) {
  const itemsAmount = itemsAmountOf(order);
  // 장바구니 주문은 장바구니에서 본 배송비 그대로 (productOrder.service createCartOrder)
  const shippingFee =
    order.shipping_fee_fixed ?? (itemsAmount >= CHECKOUT_RULES.FREE_SHIPPING_MIN ? 0 : CHECKOUT_RULES.SHIPPING_FEE);

  let coupon = null;
  let couponDiscount = 0;
  if (couponId) {
    const row = await couponService.findOwnedCoupon(userId, String(couponId));
    const { discount, reason } = couponService.evaluateCoupon(row, await couponContext(userId, order));
    if (!discount) throw new AppError(400, 'COUPON_NOT_USABLE', reason ?? '이 주문에는 쓸 수 없는 쿠폰이에요.');
    coupon = { id: row.id, name: row.name };
    couponDiscount = discount;
  }

  const afterCoupon = itemsAmount + shippingFee - couponDiscount;
  const pointBalance = await pointService.getBalance(userId);
  const maxPoints = Math.max(0, Math.min(pointBalance, afterCoupon));
  const pointsUsed = int(pointsToUse ?? 0, '적립금', { min: 0, max: 100_000_000 });
  if (pointsUsed > pointBalance) throw new AppError(400, 'POINTS_EXCEEDED', '보유 적립금보다 많이 쓸 수 없어요.');
  if (pointsUsed > afterCoupon) throw new AppError(400, 'POINTS_OVER_TOTAL', '결제 금액보다 많이 쓸 수 없어요.');

  const total = afterCoupon - pointsUsed;
  const earnRate = order.kind === ORDER_KIND.REORDER ? REORDER_RATE : 0;
  return {
    itemsAmount,
    shippingFee,
    freeShippingMin: CHECKOUT_RULES.FREE_SHIPPING_MIN,
    coupon,
    couponDiscount,
    pointBalance,
    maxPoints,
    pointsUsed,
    total,
    earnPoints: Math.floor(total * earnRate), // 실제로 낸 금액 기준
    earnRate,
  };
}

const toOrder = (o) => ({
  id: o.id,
  orderNo: o.order_no,
  kind: o.kind,
  status: o.status,
  title: o.title,
  items: o.items,
  shipping: o.shipping,
  expiresAt: o.expires_at,
  createdAt: o.created_at,
});

// 기본 배송지 → 지난번 배송지 → 내 정보(이름 · 휴대폰) 순서로 미리 채운다
async function suggestedShipping(user, addresses) {
  const preferred = addresses.find((a) => a.isDefault);
  if (preferred) {
    const { id, name, phone, address, addressDetail, memo } = preferred;
    return { addressId: id, name, phone, address, addressDetail, memo };
  }
  const row = await userRepository.findById(user.id);
  if (row?.last_shipping) return row.last_shipping;
  const profile = await userProfileRepository.findByUser(user);
  return { name: profile?.name ?? '', phone: profile?.phone ?? '', address: '', addressDetail: '', memo: '' };
}

// GET /orders/:id/checkout — 결제 화면에 필요한 것 전부 (C-01)
export async function getCheckout(user, orderId) {
  const order = await getOwnedOrder(user.id, orderId);
  if (order.status === ORDER_STATUS.PAID) return { order: toOrder(order) }; // 프론트가 완료 화면으로 보낸다
  await getPayableOrder(user.id, orderId);

  const [coupons, methods, quote, addresses] = await Promise.all([
    couponContext(user.id, order).then((ctx) => couponService.couponOptions(user.id, ctx)),
    paymentMethodRepository.findAllByUser(user.id),
    computeQuote(user.id, order),
    listAddresses(user.id),
  ]);
  return {
    order: toOrder(order),
    // 만들기 화면에서 받은 배송 정보(사진첩 신청서 등)가 있으면 그걸 먼저 채운다
    shipping: order.shipping ?? order.shipping_hint ?? (await suggestedShipping(user, addresses)),
    addresses, // 배송지 선택 시트 (MY › 배송지 관리와 같은 목록)
    coupons,
    paymentMethods: methods.map(toMethod),
    quote,
    rules: { memoPresets: CHECKOUT_RULES.MEMO_PRESETS, memoMax: CHECKOUT_RULES.MEMO_MAX },
  };
}

// POST /orders/:id/quote { couponId, pointsToUse } — 쿠폰 · 적립금을 바꿀 때마다 다시 계산
export async function quote(user, orderId, body = {}) {
  const order = await getPayableOrder(user.id, orderId);
  return computeQuote(user.id, order, body);
}

// POST /orders/:id/pay
//   { couponId, pointsToUse, paymentMethodId, shipping, agreed: true, expectedTotal }
export async function pay(user, orderId, body = {}) {
  if (paying.has(orderId)) throw new AppError(409, 'PAYMENT_IN_PROGRESS', '결제를 처리하고 있어요. 잠시만 기다려 주세요.');
  paying.add(orderId);
  try {
    const order = await getPayableOrder(user.id, orderId);
    if (body.agreed !== true) throw new AppError(400, 'AGREEMENT_REQUIRED', '주문 내용 확인 및 결제에 동의해 주세요.');
    const shipping = parseShipping(body.shipping);
    const q = await computeQuote(user.id, order, body);

    // 화면에서 본 금액과 서버 계산이 다르면 결제하지 않는다 (쿠폰 만료 · 적립금 소멸 등)
    if (int(body.expectedTotal, '결제 금액', { min: 0 }) !== q.total) {
      throw new AppError(409, 'PRICE_CHANGED', '결제 금액이 바뀌었어요. 금액을 다시 확인해 주세요.');
    }

    let method = null;
    let payment = null;
    if (q.total > 0) {
      if (!body.paymentMethodId) throw new AppError(400, 'PAYMENT_METHOD_REQUIRED', '결제 수단을 골라 주세요.');
      method = await getOwnedMethod(user.id, String(body.paymentMethodId));
      payment = await chargeBillingKey({ billingKey: method.billing_key, amount: q.total, orderName: order.title });
    }

    // ── 여기부터는 승인 이후 ──
    const paidAt = payment?.approvedAt ?? new Date().toISOString();
    const orderNo = `RE${paidAt.slice(2, 10).replaceAll('-', '')}-${order.id.slice(0, 4).toUpperCase()}`;
    const usedFor = order.title;
    if (q.coupon) await couponService.markCouponUsed(q.coupon.id, usedFor);
    if (q.pointsUsed) await pointService.spendPoints(user.id, q.pointsUsed, { reason: '주문에 사용', sourceLabel: usedFor });

    const paid = await orderRepository.update(order.id, {
      status: ORDER_STATUS.PAID,
      order_no: orderNo,
      shipping,
      quote: q,
      coupon_id: q.coupon?.id ?? null,
      points_used: q.pointsUsed,
      total: q.total,
      payment_method_id: method?.id ?? null,
      payment_method_label: method ? methodLabel(method) : '적립금 · 쿠폰',
      payment_key: payment?.paymentKey ?? null,
      paid_at: paidAt,
    });
    // 만든 · 넘긴 프로젝트 (장바구니 주문은 여러 권 — 첫 권이 대표)
    const projects = [].concat((await FULFILL[order.kind]?.(user.id, paid)) ?? []);
    const project = projects[0];
    if (project) {
      await orderRepository.update(order.id, { project_id: project.id });
      // DB 프로젝트면 주문 · 결제도 DB(orders · order_items · payments)에 남기고 프로젝트들에 주문을 붙인다
      if (projectRepository.isDbProject(project)) {
        await orderRepository.saveToDb({ ...paid, eta_date: project.expected_arrival_at?.slice(0, 10) }, project.id);
        for (const p of projects.filter(projectRepository.isDbProject)) {
          await projectRepository.update(p.id, { order_id: order.id });
        }
      }
    }
    // 알림함 — 결제한 책마다 (재주문 · 장바구니 · 만들기 모두)
    for (const p of projects) {
      await notify(user.id, {
        event: 'order_paid',
        title: `「${p.title}」 결제가 끝났어요`,
        body: '제작을 시작할게요. 진행 상황은 내 기록에서 볼 수 있어요.',
        targetScreen: 'record',
        targetId: p.id,
      });
    }
    if (q.earnPoints) {
      await pointService.earnPoints(user.id, q.earnPoints, { reason: '재구매 적립', sourceLabel: usedFor });
    }
    await userRepository.update(user.id, { last_shipping: shipping }); // 다음 주문에 미리 채운다
    await rememberIfFirst(user.id, shipping, { email: user.email }); // 저장된 배송지가 없으면 이번 주소를 기본 배송지로

    return { orderId: order.id, orderNo, total: q.total };
  } finally {
    paying.delete(orderId);
  }
}

// GET /orders/:id — 결제 완료 화면 (C-05) · 주문 상세 · 영수증 (Y-06)
export async function getOrder(user, orderId) {
  const order = await getOwnedOrder(user.id, orderId);
  return {
    ...toOrder(order),
    quote: order.quote ?? null,
    total: order.total ?? null,
    paidAt: order.paid_at ?? null,
    paymentMethodLabel: order.payment_method_label ?? null,
    // 승인 번호는 끝 8자리만 (영수증 확인용)
    approvalNo: order.payment_key ? String(order.payment_key).replace(/[^A-Za-z0-9]/g, '').slice(-8).toUpperCase() : null,
    projectId: order.project_id ?? null,
    buyer: { email: user.email ?? null },
    seller: RECEIPT_SELLER,
  };
}

// 영수증에 찍는 판매자 정보 — TODO(운영): 사업자 등록 후 실제 값으로
const RECEIPT_SELLER = Object.freeze({ name: 'RE (시연)', businessNo: '000-00-00000', contact: '고객센터 · MY › 고객센터' });

const ORDER_STATUS_LABEL = { paid: '결제 완료', canceled: '취소', expired: '만료' };

// GET /orders — 주문 내역 (Y-06). 결제가 끝난 주문만 보여준다 (결제 전 주문서는 24시간 뒤 사라진다).
export async function listOrders(user) {
  const orders = await orderRepository.findAllByUser(user.id);
  return orders
    .filter((o) => o.status === ORDER_STATUS.PAID || o.status === ORDER_STATUS.CANCELED)
    .map((o) => ({
      id: o.id,
      orderNo: o.order_no,
      title: o.items[0]?.title ?? o.title,
      productLabel: o.items[0]?.productLabel ?? null,
      summary: o.items.map((i) => `${i.label} · ${i.quantity}권`).join(', '),
      coverTone: o.items[0]?.coverTone ?? 0,
      status: o.status,
      statusLabel: ORDER_STATUS_LABEL[o.status] ?? o.status,
      total: o.total ?? 0,
      paidAt: o.paid_at ?? o.created_at,
      projectId: o.project_id ?? null,
    }));
}
