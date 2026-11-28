// 테이블: orders (+ 지금은 order_items · payments 를 한 행에 같이 둔다)
//   노션 DB 통합본: orders · order_items · payments 는 결제 파트 소유.
//   결제 화면이 쓰는 주문서(쿠폰 · 적립금 · 배송지 · 만료 시각)는 아직 시연 저장소에 둔다.
//   결제가 끝난 주문 중 DB 프로젝트에 붙는 것은 saveToDb 로 orders · order_items · payments 에도 남긴다.
//   TODO(DB · 결제 파트): 주문서까지 Supabase 로 옮길 때 이 파일 안쪽만 바꾼다.
import { DELIVERY_LABEL, toAppProductType, toDbProductType } from '../constants/products.js';
import { PRODUCT_LABEL } from '../constants/records.js';
import { supabase } from '../lib/supabase.js';
import * as db from './_mock/db.js';
import { unwrap } from './_supabaseErrors.js';

const T = 'orders';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DB_SELECT = '*, order_items(*), payments(*)';

// DB 에만 남은 결제 완료 주문(서버를 다시 켜면 시연 저장소의 주문서는 사라진다) → 결제 화면 주문 모양
function fromDb(row) {
  const items = (row.order_items ?? []).map((item) => {
    const productType = toAppProductType(item.product_type);
    return {
      label: item.options?.label ?? DELIVERY_LABEL[item.delivery_type],
      title: item.options?.title ?? '',
      productType,
      productLabel: PRODUCT_LABEL[productType],
      deliveryType: item.delivery_type,
      coverTone: 0,
      unitPrice: item.unit_price,
      quantity: item.quantity,
      amount: item.options?.amount ?? item.unit_price * item.quantity,
    };
  });
  const payment = (row.payments ?? []).find((p) => p.status === 'paid') ?? null;
  return {
    id: row.id,
    user_id: row.user_id,
    kind: 'new_product',
    status: row.status === 'canceled' ? 'canceled' : 'paid',
    order_no: row.order_no,
    title: items[0] ? `${items[0].title} ${items[0].productLabel}` : row.order_no,
    items,
    shipping: null, // DB orders 에 배송지 컬럼이 없다 (TODO 결제 파트)
    quote: {
      itemsAmount: row.subtotal,
      shippingFee: row.shipping_fee,
      couponDiscount: row.coupon_discount,
      pointsUsed: row.point_used,
      total: row.total,
      coupon: null,
    },
    total: row.total,
    payment_method_label: payment ? '저장된 결제 수단' : '적립금 · 쿠폰',
    payment_key: payment?.pg_tid ?? null,
    paid_at: payment?.paid_at ?? row.created_at,
    project_id: row.project_id,
    created_at: row.created_at,
    source: 'db',
  };
}

export async function findById(id) {
  const mock = db.findById(T, id);
  if (mock || !supabase || !UUID.test(String(id))) return mock;
  const row = unwrap(await supabase.from(T).select(DB_SELECT).eq('id', id).maybeSingle());
  return row ? fromDb(row) : null;
}

export async function findAllByUser(userId) {
  db.ensureSeed(userId);
  const mock = db.findMany(T, (r) => r.user_id === userId);
  const known = new Set(mock.map((o) => o.id));
  const real = supabase
    ? unwrap(await supabase.from(T).select(DB_SELECT).eq('user_id', userId)).filter((r) => !known.has(r.id)).map(fromDb)
    : [];
  return [...mock, ...real].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function insert(row) {
  return db.insert(T, row);
}

export async function update(id, patch) {
  return db.update(T, id, patch);
}

// 결제 완료된 주문을 DB 에 남긴다 (같은 id). project 는 DB 프로젝트여야 한다 (orders.project_id FK).
export async function saveToDb(order, projectId) {
  if (!supabase) return null;
  const q = order.quote;
  unwrap(
    await supabase.from(T).insert({
      id: order.id,
      project_id: projectId,
      user_id: order.user_id,
      order_no: order.order_no,
      status: 'paid',
      subtotal: q.itemsAmount,
      extra_qr_count: 0,
      extra_qr_fee: 0,
      coupon_discount: q.couponDiscount,
      point_used: q.pointsUsed,
      shipping_fee: q.shippingFee,
      total: q.total,
      eta_date: order.eta_date ?? null,
    }),
  );
  unwrap(
    await supabase.from('order_items').insert(
      order.items.map((item) => ({
        order_id: order.id,
        product_type: toDbProductType(item.productType),
        delivery_type: item.deliveryType ?? 'print',
        quantity: item.quantity,
        unit_price: item.unitPrice,
        options: { title: item.title, label: item.label, amount: item.amount, ...(item.options ?? {}) },
      })),
    ),
  );
  if (q.total > 0) {
    unwrap(
      await supabase.from('payments').insert({
        order_id: order.id,
        pg_provider: 'mock', // TODO(결제 파트): 실제 PG 연동 시 PG 이름
        pg_tid: order.payment_key,
        amount: q.total,
        status: 'paid',
        paid_at: order.paid_at,
      }),
    );
  }
  return order.id;
}
