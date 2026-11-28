// 테이블: orders (+ 지금은 order_items · payments 를 한 행에 같이 둔다)
//   노션 DB 통합본: orders · order_items · payments 는 결제 파트 소유.
//   결제 화면이 쓰는 주문서(쿠폰 · 적립금 · 배송지 · 만료 시각)는 아직 시연 저장소에 둔다.
//   결제가 끝난 주문 중 DB 프로젝트에 붙는 것은 saveToDb 로 orders · order_items · payments 에도 남긴다.
//   TODO(DB · 결제 파트): 주문서까지 Supabase 로 옮길 때 이 파일 안쪽만 바꾼다.
import { toDbProductType } from '../constants/products.js';
import { supabase } from '../lib/supabase.js';
import * as db from './_mock/db.js';
import { unwrap } from './_supabaseErrors.js';

const T = 'orders';

export async function findById(id) {
  return db.findById(T, id);
}

export async function findAllByUser(userId) {
  db.ensureSeed(userId);
  return db.findMany(T, (r) => r.user_id === userId).sort((a, b) => b.created_at.localeCompare(a.created_at));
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
