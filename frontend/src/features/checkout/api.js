// 결제 API (백엔드 /api/v1/orders/*)
//
// 보안: 금액은 전부 서버가 계산한다. 화면은 quote 결과를 보여주기만 하고,
//       결제 요청에는 화면에서 본 금액(expectedTotal)을 같이 보내 서버 계산과 다르면 결제되지 않게 한다.
//       카드 정보는 보내지 않는다 — 저장된 결제 수단 id 만 보낸다.
import { client } from '../../api/client.js';

export const fetchCheckout = (orderId) => client.get(`/orders/${orderId}/checkout`);

// { couponId, pointsToUse } → { itemsAmount, shippingFee, couponDiscount, pointsUsed, maxPoints, total, earnPoints, ... }
export const quoteOrder = (orderId, body) => client.post(`/orders/${orderId}/quote`, body);

// { couponId, pointsToUse, paymentMethodId, shipping, agreed, expectedTotal } → { orderId, orderNo, total }
export const payOrder = (orderId, body) => client.post(`/orders/${orderId}/pay`, body);

export const fetchOrder = (orderId) => client.get(`/orders/${orderId}`);

// 만들기 화면의 「결제하기」 → 주문서 만들기. 가격은 서버가 정한다 (여기선 무엇을 · 몇 개 · 어떻게 받을지만 보낸다)
//   { productType: 'photobook'|'recipebook'|'letterbook'|'keyring', projectId?, title, deliveryType, quantity, cover?, giftWrap?, shipping? }
//   → { orderId, amount }
export const createOrder = (body) => client.post('/orders', body);

// Y-06 주문 내역 (결제 완료 · 취소) → [{ id, orderNo, title, productLabel, summary, status, statusLabel, total, paidAt, projectId }]
export const fetchOrders = () => client.get('/orders');

// 장바구니 「주문하기」 → 고른 책(시안 확정)으로 주문서. 금액 · 줄은 서버가 장바구니에서 다시 계산한다 → { orderId, amount }
export const createCartOrder = () => client.post('/orders/from-cart');
