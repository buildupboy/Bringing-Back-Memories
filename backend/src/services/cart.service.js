// 장바구니 — 시안을 확정한 책만 주문할 수 있다.
// 가격은 저장하지 않고 열 때마다 계산한다 (get_cart). 주문서로 넘어갈 때만 주문 테이블에 금액을 고정한다.
//   한 권 가격 = base + 표지 price_delta
//   줄 금액   = 한 권 가격 + 한 권 가격 × (권수 − 1) × (1 − extra_copy 할인율)
//              + (디지털본 ? digital : 0) + (선물 포장 ? gift_wrap : 0)
import * as bookSpecRepository from '../repositories/book_spec.repository.js';
import * as cartItemRepository from '../repositories/cart_item.repository.js';
import * as productOptionRepository from '../repositories/product_option.repository.js';
import * as projectRepository from '../repositories/project.repository.js';
import { AppError } from '../utils/AppError.js';
import { addDays, monthDayLabel, todayKst } from '../utils/date.js';
import { toClientType, toDbType } from '../utils/productType.js';
import { assertUuid, isUuid } from '../utils/validate.js';

const MAX_QUANTITY = 10;
const FREE_SHIPPING_FROM = 50000; // 팀 결정 전 제안값
const SHIPPING_FEE = 3500;
const PRODUCTION_DAYS = 7;
const SHIPPING_DAYS = 3;
const GIFT_MESSAGE_MAX = 100;

// 주문 가능한 상태는 confirmed 하나. 인쇄 이후 · 취소된 프로젝트는 장바구니에 보이지 않는다.
const ORDERABLE = 'confirmed';
const HIDDEN = ['printing', 'shipping', 'completed', 'canceled'];
const WAITING_PROOF = ['awaiting_customer', 'revising'];

function statusView(status) {
  if (status === ORDERABLE) return { statusLabel: '시안 확정', actionLabel: null };
  if (WAITING_PROOF.includes(status)) return { statusLabel: '시안 확인 대기', actionLabel: '시안 보기' };
  return { statusLabel: '만드는 중', actionLabel: '이어하기' };
}

const NO_OPTIONS = { base: 0, covers: [], digital: null, giftWrap: null, extraCopyRate: 0 };

// product_options 행 → 품목별 { base, covers, digital, giftWrap, extraCopyRate }
function indexOptions(rows) {
  const byType = {};
  for (const r of rows) {
    const o = (byType[r.product_type] ??= { base: 0, covers: [], digital: null, giftWrap: null, extraCopyRate: 0 });
    if (r.kind === 'base') o.base = r.price_delta;
    if (r.kind === 'cover') o.covers.push(r);
    if (r.kind === 'digital') o.digital = r;
    if (r.kind === 'gift_wrap') o.giftWrap = r;
    if (r.kind === 'extra_copy') o.extraCopyRate = Number(r.discount_rate ?? 0);
  }
  return byType;
}

function linePrice(opt, item) {
  const cover = opt.covers.find((c) => c.code === item.cover_option);
  const unit = opt.base + (cover?.price_delta ?? 0);
  return Math.round(
    unit +
      unit * (item.quantity - 1) * (1 - opt.extraCopyRate) +
      (item.add_digital && opt.digital ? opt.digital.price_delta : 0) +
      (item.gift_wrap && opt.giftWrap ? opt.giftWrap.price_delta : 0),
  );
}

// ---------------------------------------------------------------------
// GET /cart
// ---------------------------------------------------------------------
export async function getCart(user) {
  const [items, projects] = await Promise.all([cartItemRepository.findAllByUser(user.id), projectRepository.findAllByUser(user.id)]);
  const projectOf = Object.fromEntries(projects.map((p) => [p.id, p]));
  const rows = items.filter((it) => projectOf[it.project_id] && !HIDDEN.includes(projectOf[it.project_id].status));

  const types = [...new Set(rows.map((it) => projectOf[it.project_id].product_type))];
  const [optionRows, specs] = await Promise.all([
    productOptionRepository.findActiveByProductTypes(types),
    bookSpecRepository.findByProjects(rows.map((it) => it.project_id)),
  ]);
  const options = indexOptions(optionRows);
  const specOf = Object.fromEntries(specs.map((s) => [s.project_id, s]));

  const lines = rows.map((it) => {
    const p = projectOf[it.project_id];
    const opt = options[p.product_type] ?? NO_OPTIONS;
    const orderable = p.status === ORDERABLE;
    const coverLabel = opt.covers.find((c) => c.code === it.cover_option)?.label;
    const pages = specOf[p.id]?.page_count;
    return {
      id: it.id,
      projectId: p.id,
      title: p.title,
      productType: toClientType(p.product_type),
      status: p.status,
      orderable,
      // 주문할 수 없는 줄은 항상 선택 해제로 취급한다
      isSelected: orderable && it.is_selected,
      ...statusView(p.status),
      actionTo: `/records/${p.id}`,
      quantity: it.quantity,
      coverOption: it.cover_option,
      addDigital: it.add_digital,
      giftWrap: it.gift_wrap,
      giftMessage: it.gift_message,
      spec: [coverLabel, pages && `${pages}쪽`].filter(Boolean).join(' · '),
      extra: [it.gift_wrap && '선물 포장 · 메시지 카드 포함', it.add_digital && opt.digital && '디지털본 포함'].filter(Boolean).join(' · '),
      lineTotal: linePrice(opt, it),
      discountLabel: it.quantity > 1 && opt.extraCopyRate ? `둘째 권부터 ${Math.round(opt.extraCopyRate * 100)}% 할인` : null,
    };
  });

  const selected = lines.filter((l) => l.isSelected);
  const subtotal = selected.reduce((sum, l) => sum + l.lineTotal, 0);
  const shipping = subtotal === 0 || subtotal >= FREE_SHIPPING_FROM ? 0 : SHIPPING_FEE;
  const inCart = new Set(items.map((it) => it.project_id));

  return {
    items: lines,
    summary: {
      selectedCount: selected.length,
      selectedQuantity: selected.reduce((sum, l) => sum + l.quantity, 0),
      subtotal,
      shipping,
      total: subtotal + shipping,
      freeShippingFrom: FREE_SHIPPING_FROM,
    },
    delivery: { etaLabel: monthDayLabel(addDays(todayKst(), PRODUCTION_DAYS + SHIPPING_DAYS)), productionDays: PRODUCTION_DAYS },
    // 빈 장바구니에서 보여 줄 "담을 수 있는 책" — 만들고 있지만 아직 담지 않은 프로젝트
    suggestions: projects
      .filter((p) => !inCart.has(p.id) && !['draft', ...HIDDEN].includes(p.status))
      .map((p) => {
        const view = statusView(p.status);
        return {
          projectId: p.id,
          title: p.title,
          productType: toClientType(p.product_type),
          sub:
            p.status === ORDERABLE
              ? '시안 확정 · 담을 수 있어요'
              : view.actionLabel === '시안 보기'
                ? '시안 도착 · 확정하면 담겨요'
                : `편집 중 · ${p.current_step}/${p.total_steps}단계`,
          actionLabel: p.status === ORDERABLE ? '담기' : view.actionLabel === '시안 보기' ? '시안 확인' : view.actionLabel,
          actionTo: `/records/${p.id}`,
        };
      }),
  };
}

// ---------------------------------------------------------------------
// GET /cart/options?productType=
// ---------------------------------------------------------------------
export async function getOptions(productType) {
  const dbType = toDbType(productType);
  if (!dbType) throw new AppError(400, 'INVALID_INPUT', 'productType 이 올바르지 않아요.');
  const opt = indexOptions(await productOptionRepository.findActiveByProductTypes([dbType]))[dbType];
  if (!opt) throw new AppError(404, 'OPTIONS_NOT_FOUND', '이 품목의 가격 정보가 없어요.');
  return {
    productType: toClientType(dbType),
    startPrice: opt.base,
    covers: opt.covers.map((c) => ({ code: c.code, label: c.label, priceDelta: c.price_delta, isDefault: c.is_default })),
    digital: opt.digital && { label: opt.digital.label, desc: opt.digital.description, priceDelta: opt.digital.price_delta },
    giftWrap: opt.giftWrap && { label: opt.giftWrap.label, desc: opt.giftWrap.description, priceDelta: opt.giftWrap.price_delta },
    extraCopyRate: opt.extraCopyRate,
    maxQuantity: MAX_QUANTITY,
  };
}

// ---------------------------------------------------------------------
// POST /cart/items — 담기 (add_to_cart). 이미 담긴 프로젝트면 권수만 더한다
// ---------------------------------------------------------------------
export async function addItem(user, { projectId, quantity = 1 }) {
  if (!isUuid(projectId)) throw new AppError(400, 'INVALID_INPUT', 'projectId 가 올바르지 않아요.');
  const qty = toQuantity(quantity);
  const project = await projectRepository.findByIdForUser(user.id, projectId);
  if (!project) throw new AppError(404, 'PROJECT_NOT_FOUND', '프로젝트를 찾을 수 없어요.');
  if (['draft', ...HIDDEN].includes(project.status)) {
    throw new AppError(409, 'PROJECT_NOT_ADDABLE', '지금 상태에서는 장바구니에 담을 수 없어요.');
  }

  const existing = await cartItemRepository.findByProjectForUser(user.id, projectId);
  if (existing) {
    await cartItemRepository.update(user.id, existing.id, { quantity: Math.min(MAX_QUANTITY, existing.quantity + qty) });
    return { id: existing.id };
  }
  const opt = indexOptions(await productOptionRepository.findActiveByProductTypes([project.product_type]))[project.product_type];
  const defaultCover = opt?.covers.find((c) => c.is_default)?.code ?? null;
  const row = await cartItemRepository.insert({ user_id: user.id, project_id: projectId, quantity: qty, cover_option: defaultCover });
  return { id: row.id };
}

// ---------------------------------------------------------------------
// PATCH /cart/items/:id — 권수 · 표지 · 디지털본 · 선물 포장 · 선택
// ---------------------------------------------------------------------
export async function updateItem(user, id, body) {
  const item = await findItemOr404(user, id);
  const patch = {};

  if (body.quantity !== undefined) patch.quantity = toQuantity(body.quantity);
  if (body.isSelected !== undefined) patch.is_selected = Boolean(body.isSelected);
  if (body.addDigital !== undefined) patch.add_digital = Boolean(body.addDigital);
  if (body.giftWrap !== undefined) patch.gift_wrap = Boolean(body.giftWrap);
  if (body.giftMessage !== undefined) {
    const msg = body.giftMessage === null ? null : String(body.giftMessage).trim();
    if (msg && msg.length > GIFT_MESSAGE_MAX) throw new AppError(400, 'INVALID_INPUT', `카드 문구는 ${GIFT_MESSAGE_MAX}자까지예요.`);
    patch.gift_message = msg || null;
  }
  // 선물 포장을 끄면 카드 문구도 지운다
  if ((patch.gift_wrap ?? item.gift_wrap) === false) patch.gift_message = null;

  if (body.coverOption !== undefined) {
    const project = await projectRepository.findByIdForUser(user.id, item.project_id);
    const opt = indexOptions(await productOptionRepository.findActiveByProductTypes([project.product_type]))[project.product_type];
    if (!opt?.covers.some((c) => c.code === body.coverOption)) {
      throw new AppError(400, 'INVALID_INPUT', '고를 수 없는 표지예요.');
    }
    patch.cover_option = body.coverOption;
  }

  if (!Object.keys(patch).length) throw new AppError(400, 'INVALID_INPUT', '바꿀 값이 없어요.');
  await cartItemRepository.update(user.id, item.id, patch);
  return null;
}

// ---------------------------------------------------------------------
// DELETE /cart/items/:id
// ---------------------------------------------------------------------
export async function removeItem(user, id) {
  const item = await findItemOr404(user, id);
  await cartItemRepository.removeMany(user.id, [item.id]);
  return null;
}

async function findItemOr404(user, id) {
  assertUuid(id, 'CART_ITEM_NOT_FOUND', '장바구니에 없는 책이에요.');
  const item = await cartItemRepository.findByIdForUser(user.id, id);
  if (!item) throw new AppError(404, 'CART_ITEM_NOT_FOUND', '장바구니에 없는 책이에요.');
  return item;
}

function toQuantity(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > MAX_QUANTITY) {
    throw new AppError(400, 'INVALID_INPUT', `권수는 1~${MAX_QUANTITY} 사이 정수여야 해요.`);
  }
  return n;
}
