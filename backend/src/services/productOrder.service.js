// 만들기 → 결제 → 내 기록
//
//   사진첩 · 레시피북 · 서간집 · 키링 화면의 마지막 「결제하기」가 POST /orders 로 주문서를 만들고,
//   결제 화면(/checkout/:orderId)에서 결제가 끝나면 fulfillProductOrder 가 내 기록 「진행 중」에 프로젝트를 올린다.
//
// 원칙
//   - 가격은 서버가 product_options(DB)로 정한다. 프론트가 보낸 금액 · 견적은 받지 않는다.
//   - 이미 만들어 둔 프로젝트(사진첩은 작업 중에 DB 프로젝트를 만든다)가 있으면 그 프로젝트를 그대로 쓴다.
import { CHECKOUT_RULES, ORDER_KIND, ORDER_STATUS } from '../constants/checkout.js';
import {
  DELIVERY_LABEL,
  DELIVERY_TYPES,
  FALLBACK_PRODUCT_OPTIONS,
  ORDER_LIMITS,
  PRINT_ONLY_PRODUCTS,
  PRODUCT_TYPE,
  toAppProductType,
} from '../constants/products.js';
import { PRODUCT_LABEL, stepTemplateFor } from '../constants/records.js';
import { supabase } from '../lib/supabase.js';
import * as historyRepository from '../repositories/projectStatusHistory.repository.js';
import * as orderRepository from '../repositories/order.repository.js';
import * as productOptionRepository from '../repositories/product_option.repository.js';
import * as projectRepository from '../repositories/project.repository.js';
import * as userAccountRepository from '../repositories/userAccount.repository.js';
import { AppError } from '../utils/AppError.js';
import { DAY_MS } from '../utils/dates.js';
import { bool, int, oneOf, str } from '../utils/validate.js';
import { parseShipping } from './address.service.js';
import { getOwnedProject } from './projectTimeline.js';

// 주문할 수 있는 프로젝트 상태 (이미 결제한 프로젝트는 다시 주문서를 만들지 않는다)
const ORDERABLE_STATUSES = ['draft', 'collecting'];

// 만들기 화면에서 결제 전에 이미 끝낸 단계 — 레시피북은 최종 확인(R-21)에서 계량을 모두 승인해야 결제할 수 있다
const DONE_BEFORE_PAYMENT = { 'recipe-book': ['measure_check'] };

async function optionsFor(productType) {
  const rows = supabase ? await productOptionRepository.findActiveByProductTypes([productType]) : [];
  return rows.length ? rows : FALLBACK_PRODUCT_OPTIONS.filter((r) => r.product_type === productType);
}

// 상품 금액 — 기본가 + 표지 + 디지털 함께 받기, 둘째 권부터 할인, 선물 포장은 주문당 한 번
export function priceProduct(options, { deliveryType, quantity, cover, giftWrap }) {
  const find = (kind, code) => options.find((o) => o.kind === kind && (!code || o.code === code));
  const base = find('base');
  if (!base) throw new AppError(503, 'PRICE_UNAVAILABLE', '가격 정보를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.');

  let coverRow = null;
  if (cover) {
    coverRow = find('cover', cover);
    if (!coverRow) throw new AppError(400, 'INVALID_INPUT', '고를 수 없는 표지예요.');
  }
  const digital = deliveryType === 'print_digital' ? find('digital') : null;
  // ★ 디지털만 받는 가격은 아직 정해지지 않았다 → 기본가로 둔다 (결제 파트 · 회의에서 확정)
  const unitPrice = base.price_delta + (coverRow?.price_delta ?? 0) + (digital?.price_delta ?? 0);
  const extraRate = Number(find('extra_copy')?.discount_rate ?? 0);
  const extraUnit = Math.round(unitPrice * (1 - extraRate));
  const gift = giftWrap ? (find('gift_wrap')?.price_delta ?? 0) : 0;
  return {
    unitPrice,
    amount: unitPrice + extraUnit * (quantity - 1) + gift,
    extraRate,
    giftWrapFee: gift,
    coverLabel: coverRow?.label ?? null,
  };
}

// 만들기 화면에서 온 배송 정보는 미리 채우기용이다. 형식이 맞지 않으면 버리고, 결제 화면에서 다시 받는다.
function shippingHint(value) {
  if (!value) return null;
  try {
    return parseShipping(value);
  } catch {
    return null;
  }
}

// POST /orders
//   { productType, projectId?, title, deliveryType, quantity, cover?, giftWrap?, shipping? }
export async function createProductOrder(user, body = {}) {
  const productType = oneOf(body.productType, '상품', Object.keys(PRODUCT_TYPE));
  const deliveryType = oneOf(body.deliveryType ?? 'print', '받는 방식', DELIVERY_TYPES);
  if (PRINT_ONLY_PRODUCTS.includes(productType) && deliveryType !== 'print') {
    throw new AppError(400, 'INVALID_INPUT', '키링은 실물로만 받을 수 있어요.');
  }
  const quantity = int(body.quantity ?? 1, '수량', { min: 1, max: ORDER_LIMITS.QUANTITY_MAX });
  const giftWrap = bool(body.giftWrap ?? false, '선물 포장');
  const cover = body.cover ? str(body.cover, '표지', { max: 20 }) : null;

  let project = null;
  if (body.projectId) {
    project = await getOwnedProject(user.id, String(body.projectId));
    if (toAppProductType(productType) !== project.product_type) {
      throw new AppError(400, 'INVALID_INPUT', '프로젝트와 상품 종류가 달라요.');
    }
    if (!ORDERABLE_STATUSES.includes(project.status)) {
      throw new AppError(409, 'PROJECT_ALREADY_ORDERED', '이미 주문한 책이에요. 내 기록에서 진행 상황을 확인해 주세요.');
    }
  }
  const title = str(body.title ?? project?.title, '책 제목', { max: ORDER_LIMITS.TITLE_MAX });

  const price = priceProduct(await optionsFor(productType), { deliveryType, quantity, cover, giftWrap });
  const appType = toAppProductType(productType);
  const productLabel = PRODUCT_LABEL[appType];

  const order = await orderRepository.insert({
    user_id: user.id,
    kind: ORDER_KIND.NEW_PRODUCT,
    status: ORDER_STATUS.PENDING,
    title: `${title} ${productLabel}`,
    items: [
      {
        label: [DELIVERY_LABEL[deliveryType], price.coverLabel].filter(Boolean).join(' · '),
        title,
        productType: appType,
        productLabel,
        deliveryType,
        coverTone: 0,
        unitPrice: price.unitPrice,
        quantity,
        amount: price.amount,
        options: { cover: price.coverLabel, giftWrap, extraCopyRate: price.extraRate },
      },
    ],
    payload: { productType, projectId: project?.id ?? null, title, deliveryType, quantity },
    coupon_kind: 'new',
    shipping_hint: shippingHint(body.shipping),
    expires_at: new Date(Date.now() + CHECKOUT_RULES.ORDER_EXPIRE_HOURS * 3600 * 1000).toISOString(),
  });
  return { orderId: order.id, amount: price.amount };
}

// 결제 완료 → 내 기록 「진행 중」 (order.service 의 FULFILL 에서 부른다)
export async function fulfillProductOrder(userId, order) {
  const { projectId, productType, title, quantity } = order.payload;
  const appType = toAppProductType(productType);
  const now = new Date().toISOString();

  let project;
  if (projectId) {
    project = await getOwnedProject(userId, projectId);
    project = await projectRepository.update(project.id, { status: 'producing', order_no: order.order_no });
  } else {
    // Supabase 가 연결돼 있으면 DB 에 만든다 → 서버를 다시 켜도 남는다
    if (supabase) await userAccountRepository.ensureRow({ id: userId });
    project = await projectRepository.insert(
      {
        owner_id: userId,
        product_type: appType,
        title,
        intake_method: 'mobile',
        status: 'producing',
        order_no: order.order_no,
        order_id: order.id,
        thumb_tone: 0,
        quantity,
        shipping: order.shipping,
        has_physical: order.payload.deliveryType !== 'digital',
      },
      { store: 'db' },
    );
  }

  // 단계 이력 — 이미 있으면 그대로 둔다 (예: 다시 결제 시도)
  const existing = await historyRepository.findAllByProject(project.id);
  if (existing.length === 0) {
    const template = stepTemplateFor(appType, 'mobile');
    const doneKeys = new Set([template[0].key, ...(DONE_BEFORE_PAYMENT[appType] ?? [])]);
    const currentIndex = template.findIndex((step) => !doneKeys.has(step.key));
    let expected = Date.now();
    for (const [i, step] of template.entries()) {
      const state = doneKeys.has(step.key) ? 'done' : i === currentIndex ? 'current' : 'pending';
      if (state !== 'done') expected += step.days * DAY_MS;
      await historyRepository.insert({
        project_id: project.id,
        seq: i + 1,
        key: step.key,
        label: step.label,
        state,
        needs_customer: step.needsCustomer,
        action: step.action,
        occurred_at: state === 'done' ? now : null,
        expected_at: state === 'done' ? null : new Date(expected).toISOString(),
        detail: i === 0 ? `${PRODUCT_LABEL[appType]} · ${order.items[0].label} · 결제 완료` : null,
        progress_text: null,
        due_at: null,
      });
    }
    project = await projectRepository.update(project.id, {
      expected_arrival_at: new Date(expected).toISOString(),
      current_step: currentIndex + 1,
      total_steps: template.length,
    });
  }
  return project;
}
