// 시연용 결제 내역 — 시드 프로젝트 중 주문 번호가 있는 것마다 결제 완료 주문을 하나씩 만든다.
//   MY › 주문 내역 · 영수증 (Y-06) 과 주문 추적의 「영수증」 버튼이 바로 보이게 하려는 것.
import { FALLBACK_PRODUCT_OPTIONS, toDbProductType } from '../../constants/products.js';
import { PRODUCT_LABEL } from '../../constants/records.js';

const basePrice = (appType) =>
  FALLBACK_PRODUCT_OPTIONS.find((o) => o.product_type === toDbProductType(appType) && o.kind === 'base')?.price_delta ?? 0;

export function seedOrders(db, userId) {
  const card = db.findOne('payment_methods', (m) => m.user_id === userId && m.provider === 'card');
  const projects = db.findMany('projects', (p) => p.owner_id === userId && p.order_no && !p.order_id);
  for (const project of projects) {
    const deliveryType = project.has_physical === false ? 'digital' : 'print';
    const unitPrice = basePrice(project.product_type);
    const paidAt = project.created_at;
    const order = db.insert('orders', {
      user_id: userId,
      kind: 'new_product',
      status: 'paid',
      order_no: project.order_no,
      title: `${project.title} ${PRODUCT_LABEL[project.product_type]}`,
      items: [
        {
          label: deliveryType === 'digital' ? '디지털' : '실물',
          title: project.title,
          productType: project.product_type,
          productLabel: PRODUCT_LABEL[project.product_type],
          deliveryType,
          coverTone: project.thumb_tone ?? 0,
          unitPrice,
          quantity: 1,
          amount: unitPrice,
        },
      ],
      payload: { projectId: project.id },
      shipping:
        deliveryType === 'digital'
          ? null
          : { name: '동균', phone: '010-0000-0000', address: '서울시 시연구 기억로 12', addressDetail: '3층', memo: '문 앞에 놓아 주세요' },
      quote: { itemsAmount: unitPrice, shippingFee: 0, couponDiscount: 0, pointsUsed: 0, total: unitPrice, coupon: null },
      total: unitPrice,
      points_used: 0,
      payment_method_id: card?.id ?? null,
      payment_method_label: card ? `${card.display_name} ····${card.last4}` : '카드',
      payment_key: `demo_${project.order_no}`,
      paid_at: paidAt,
      project_id: project.id,
      created_at: paidAt,
    });
    db.update('projects', project.id, { order_id: order.id });
  }
}
