// 장바구니 — 만들기를 마치고 아직 결제하지 않은 책을 모아 한 번에 결제한다.
//   만들기 마지막 화면의 「장바구니 담기」가 결제 전(draft) 프로젝트를 만들어 담는다. 결제한 책은 장바구니에 보이지 않는다.
// 가격은 저장하지 않고 열 때마다 계산한다 (get_cart). 주문서로 넘어갈 때만 주문 테이블에 금액을 고정한다.
//   한 권 가격 = base + 표지 price_delta
//   줄 금액   = 한 권 가격 + 한 권 가격 × (권수 − 1) × (1 − extra_copy 할인율)
//              + (디지털본 ? digital : 0) + (선물 포장 ? gift_wrap : 0)
import * as bookSpecRepository from '../repositories/book_spec.repository.js';
import * as integratedBookRepository from '../repositories/integrated_book.repository.js';
import { extrasForProject } from './albumEstimate.service.js';
import * as cartItemRepository from '../repositories/cart_item.repository.js';
import * as productOptionRepository from '../repositories/product_option.repository.js';
import * as projectRepository from '../repositories/project.repository.js';
import * as userAccountRepository from '../repositories/userAccount.repository.js';
import { AppError } from '../utils/AppError.js';
import { addDays, monthDayLabel, todayKst } from '../utils/date.js';
import { toClientType, toDbType } from '../utils/productType.js';
import { assertUuid, isUuid } from '../utils/validate.js';
import { readRecipeBookSpec, recipeBookExtras, RECIPE_BASE, RECIPE_COVERS, RECIPE_COPY_DISCOUNT } from './recipeBookPricing.js';

const MAX_QUANTITY = 10;
const FREE_SHIPPING_FROM = 50000; // 팀 결정 전 제안값
const SHIPPING_FEE = 3500;
const PRODUCTION_DAYS = 7;
const SHIPPING_DAYS = 3;
const GIFT_MESSAGE_MAX = 100;

// 결제 전 상태 (productOrder.service 의 ORDERABLE_STATUSES 와 같다). 결제 뒤 상태의 책은 장바구니에 보이지 않는다.
const UNPAID = ['draft', 'collecting'];
const isUnpaid = (project) => UNPAID.includes(project.status);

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
  byType.recipebook = {
    ...NO_OPTIONS, ...byType.recipebook,
    base: RECIPE_BASE, covers: RECIPE_COVERS, extraCopyRate: RECIPE_COPY_DISCOUNT,
  };
  return byType;
}

function linePrice(opt, item, extras) {
  const cover = opt.covers.find((c) => c.code === item.cover_option);
  const unit = opt.base + (cover?.price_delta ?? 0) + (extras?.perCopy ?? 0);
  return Math.round(
    unit +
      unit * (item.quantity - 1) * (1 - opt.extraCopyRate) +
      (extras?.once ?? 0) +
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
  const rows = items.filter((it) => projectOf[it.project_id] && isUnpaid(projectOf[it.project_id]));

  const types = [...new Set(rows.map((it) => projectOf[it.project_id].product_type))];
  const [optionRows, specs] = await Promise.all([
    productOptionRepository.findActiveByProductTypes(types),
    bookSpecRepository.findByProjects(rows.map((it) => it.project_id)),
  ]);
  const options = indexOptions(optionRows);
  const integratedBooks = await integratedBookRepository.findByProjects(rows.filter((it) => projectOf[it.project_id].product_type === 'integratedbook').map((it) => it.project_id));
  const integratedBookOf = Object.fromEntries(integratedBooks.map((book) => [book.project_id, book]));
  const specOf = Object.fromEntries(specs.map((s) => [s.project_id, s]));
  const extrasOf = Object.fromEntries(
    await Promise.all(
      rows
        .filter((it) => projectOf[it.project_id].product_type === 'photobook')
        .map(async (it) => [it.project_id, await extrasForProject(it.project_id, optionRows.filter((r) => r.product_type === 'photobook'))]),
    ),
  );

  const lines = rows.map((it) => {
    const p = projectOf[it.project_id];
    const opt = options[p.product_type] ?? NO_OPTIONS;
    const coverLabel = opt.covers.find((c) => c.code === it.cover_option)?.label;
    const spec = specOf[p.id];
    const pages = spec?.page_count;
    const extras = p.product_type === 'recipebook' && spec?.cover_options?.recipePricing
      ? recipeBookExtras({ ...spec.cover_options.recipePricing, pageCount: pages, paper: spec.paper }) : extrasOf[p.id];
    if (p.product_type === 'integratedbook' && pages) {
      const extraPages = Math.max(0, pages - 20);
      const paperExtra = spec?.paper === 'cream' ? 4000 : 0;
      const integratedExtras = { perCopy: extraPages * 800, once: paperExtra, items: [
        ...(extraPages ? [{ label: `추가 내지 ${extraPages}쪽`, amount: extraPages * 800 }] : []),
        ...(paperExtra ? [{ label: '크림 용지', amount: paperExtra }] : []),
      ] };
      return {
        id: it.id, projectId: p.id, title: p.title, productType: toClientType(p.product_type), status: p.status,
        orderable: Boolean(integratedBookOf[p.id]), isSelected: it.is_selected, statusLabel: '결제 전', quantity: it.quantity,
        coverOption: it.cover_option, addDigital: it.add_digital, giftWrap: it.gift_wrap, giftMessage: it.gift_message,
        spec: [coverLabel, `${pages}쪽`].filter(Boolean).join(' · '),
        extra: [...integratedExtras.items.map(({ label, amount }) => `${label} +${amount.toLocaleString('ko-KR')}원`), it.gift_wrap && '선물 포장'].filter(Boolean).join(' · '),
        priceExtras: { perCopy: integratedExtras.perCopy, once: 0 },
        lineTotal: linePrice(opt, it, integratedExtras),
        discountLabel: it.quantity > 1 && opt.extraCopyRate ? `두 번째 권부터 ${Math.round(opt.extraCopyRate * 100)}% 할인` : null,
      };
    }
    return {
      id: it.id,
      projectId: p.id,
      title: p.title,
      productType: toClientType(p.product_type),
      status: p.status,
      orderable: true,
      isSelected: it.is_selected,
      statusLabel: '결제 전',
      quantity: it.quantity,
      coverOption: it.cover_option,
      addDigital: it.add_digital,
      giftWrap: it.gift_wrap,
      giftMessage: it.gift_message,
      spec: [coverLabel, pages && `${pages}쪽`].filter(Boolean).join(' · '),
      extra: [
        ...(extras?.items ?? []).filter(({ amount }) => amount > 0).map(({ label, amount }) => `${label} +${amount.toLocaleString('ko-KR')}원`),
        it.gift_wrap && '선물 포장 · 메시지 카드 포함', it.add_digital && opt.digital && '디지털본 포함',
      ].filter(Boolean).join(' · '),
      ...(extras && { priceExtras: { perCopy: extras.perCopy, once: extras.once } }),
      lineTotal: linePrice(opt, it, extras),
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
    // 빈 장바구니에서 보여 줄 "다시 담을 수 있는 책" — 결제 전이지만 장바구니에서 뺀 프로젝트
    suggestions: projects
      .filter((p) => !inCart.has(p.id) && isUnpaid(p))
      .map((p) => ({ projectId: p.id, title: p.title, productType: toClientType(p.product_type), sub: '결제 전 · 다시 담을 수 있어요' })),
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
// POST /cart/items — 담기
//   { projectId, quantity? }                                  이미 있는 결제 전 프로젝트 (사진첩 · 다시 담기)
//   { productType, title, deliveryType, quantity?, cover?, giftWrap? }   만들기 화면 → 결제 전 프로젝트를 새로 만들어 담는다
//   productType 은 POST /orders 와 같은 DB 값 (photobook · recipebook · letterbook · keyring)
//   이미 담긴 프로젝트면 권수만 더한다
// ---------------------------------------------------------------------
export async function addItem(user, body = {}) {
  const qty = toQuantity(body.quantity ?? 1);
  if (body.deliveryType === 'digital') {
    throw new AppError(400, 'DIGITAL_NOT_IN_CART', '디지털로만 받는 책은 장바구니 없이 바로 결제해 주세요.');
  }

  let project;
  if (body.projectId) {
    if (!isUuid(body.projectId)) throw new AppError(400, 'INVALID_INPUT', 'projectId 가 올바르지 않아요.');
    project = await projectRepository.findByIdForUser(user.id, body.projectId);
    if (!project) throw new AppError(404, 'PROJECT_NOT_FOUND', '프로젝트를 찾을 수 없어요.');
    if (!isUnpaid(project)) throw new AppError(409, 'PROJECT_ALREADY_ORDERED', '이미 결제한 책이에요. 내 기록에서 진행 상황을 확인해 주세요.');
    const existing = await cartItemRepository.findByProjectForUser(user.id, project.id);
    if (existing) {
      await cartItemRepository.update(user.id, existing.id, { quantity: Math.min(MAX_QUANTITY, existing.quantity + qty) });
      return { id: existing.id, projectId: project.id };
    }
  } else {
    const dbType = toDbType(body.productType);
    if (!dbType) throw new AppError(400, 'INVALID_INPUT', 'productType 이 올바르지 않아요.');
    const title = String(body.title ?? '').trim();
    const titleMax = dbType === 'recipebook' ? 60 : 40;
    if (!title || title.length > titleMax) throw new AppError(400, 'INVALID_INPUT', `책 제목은 1~${titleMax}자로 적어 주세요.`);
    const recipeSpec = dbType === 'recipebook' && body.recipeSpec ? readRecipeBookSpec(body.recipeSpec) : null;
    const integrated = dbType === 'integratedbook' ? body.integratedBook : null;
    if (dbType === 'integratedbook') {
      const count = Number(integrated?.pageCount);
      if (!integrated || integrated.version !== 1 || !Array.isArray(integrated.pages) || !Array.isArray(integrated.items) || count !== integrated.pages.length || count < 20 || count > 500) {
        throw new AppError(400, 'INVALID_INTEGRATED_BOOK', '통합 책 페이지 구성을 확인해 주세요. 20~500쪽이어야 합니다.');
      }
      if (!['square_210', 'a5', 'b5'].includes(integrated.size) || !['matte', 'gloss', 'cream'].includes(integrated.paper)) {
        throw new AppError(400, 'INVALID_INTEGRATED_BOOK', '판형과 용지 설정을 확인해 주세요.');
      }
      if (integrated.pages.some((page) => !page || typeof page.id !== 'string' || !['photo', 'recipe', 'recipespread', 'albumpage', 'letter', 'text', 'qr'].includes(page.type) || !Array.isArray(page.elements))) {
        throw new AppError(400, 'INVALID_INTEGRATED_BOOK', '책 페이지 내용이 올바르지 않아요.');
      }
      if (Buffer.byteLength(JSON.stringify(integrated), 'utf8') > 28 * 1024 * 1024) throw new AppError(413, 'INTEGRATED_BOOK_TOO_LARGE', '책에 담긴 사진이 너무 커요. 사진 크기를 줄여 주세요.');
    }
    await userAccountRepository.ensureRow({ id: user.id });
    const created = await projectRepository.insert(
      { owner_id: user.id, product_type: toClientType(dbType), title, status: 'draft' },
      { store: 'db' },
    );
    project = { id: created.id, product_type: dbType };
    if (recipeSpec || integrated) {
      try {
        if (integrated) {
          const { size, paper, pageCount } = integrated;
          await bookSpecRepository.insertSpec({ project_id: project.id, size, paper, page_count: pageCount, cover_type: body.cover || 'hard', cover_title: title });
          await integratedBookRepository.save(user.id, project.id, integrated, pageCount);
        } else {
      const { size, paper, pageCount, voiceCount, videoCount } = recipeSpec;
      const coverType = RECIPE_COVERS.find(({ code }) => code === body.cover)?.code ?? 'hard';
        await bookSpecRepository.insertSpec({
          project_id: project.id, size, paper, page_count: pageCount, cover_type: coverType, cover_title: title,
          cover_options: { recipePricing: { voiceCount, videoCount } },
        });
        }
      } catch (error) {
        await projectRepository.removeDraftForUser(user.id, project.id).catch(() => {});
        throw error;
      }
    }
  }

  const opt = indexOptions(await productOptionRepository.findActiveByProductTypes([project.product_type]))[project.product_type];
  const cover = opt?.covers.find((c) => c.code === body.cover) ?? opt?.covers.find((c) => c.is_default);
  const row = await cartItemRepository.insert({
    user_id: user.id,
    project_id: project.id,
    quantity: qty,
    cover_option: cover?.code ?? null,
    add_digital: body.deliveryType === 'print_digital',
    gift_wrap: Boolean(body.giftWrap),
  });
  return { id: row.id, projectId: project.id };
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
