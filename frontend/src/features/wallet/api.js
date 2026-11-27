// 지갑 API — 결제 수단 · 자동 결제 · 쿠폰 · 적립금 (백엔드 /api/v1/me/*)
//
// VITE_WALLET_SOURCE 로 데이터 출처를 바꾼다.
//   api  (기본) → 백엔드 호출. 백엔드는 Supabase 가 없으면 시연 데이터로 동작한다.
//   mock        → features/wallet/mocks.js (백엔드 없이 화면만 볼 때)
//
// 보안: 금액(쿠폰 할인 · 적립금 잔액)은 서버가 계산한 값을 그대로 보여준다. 프론트에서 다시 계산하지 않는다.
//       결제 수단 등록에는 PG 가 준 빌링키만 보낸다. 카드 번호 · CVC 는 이 앱을 지나가지 않는다.
import { client } from '../../api/client.js';
import { mockWallet } from './mocks.js';

export const WALLET_SOURCE = import.meta.env.VITE_WALLET_SOURCE === 'mock' ? 'mock' : 'api';
const useMock = WALLET_SOURCE === 'mock';

// ── 결제 수단 ──
export const fetchPaymentMethods = () =>
  useMock ? mockWallet.listPaymentMethods() : client.get('/me/payment-methods');

// body: { provider: 'card' | 'kakaopay' | 'tosspay', billingKey }
export const addPaymentMethod = ({ provider, billingKey }) =>
  useMock
    ? mockWallet.addPaymentMethod({ provider, billingKey })
    : client.post('/me/payment-methods', { provider, billingKey });

export const setDefaultPaymentMethod = (id) =>
  useMock ? mockWallet.setDefaultPaymentMethod(id) : client.patch(`/me/payment-methods/${id}/default`);

export const deletePaymentMethod = (id) =>
  useMock ? mockWallet.removePaymentMethod(id) : client.delete(`/me/payment-methods/${id}`);

// ── 기념일 자동 결제 ──
export const fetchAutoPay = () => (useMock ? mockWallet.getAutoPay() : client.get('/me/auto-pay'));

// body: { enabled?, limitAmount? }
export const updateAutoPay = (body) => (useMock ? mockWallet.updateAutoPay(body) : client.patch('/me/auto-pay', body));

// ── 쿠폰 ──
// status: 'available' | 'used' (used = 사용함 · 만료)
export const fetchCoupons = (status) =>
  useMock ? mockWallet.listCoupons(status) : client.get('/me/coupons', { params: { status } });

export const registerCoupon = (code) =>
  useMock ? mockWallet.registerCoupon(code) : client.post('/me/coupons', { code });

// ── 적립금 ──
export const fetchPoints = () => (useMock ? mockWallet.getPoints() : client.get('/me/points'));

export const updatePointSettings = (body) =>
  useMock ? mockWallet.updatePointSettings(body) : client.patch('/me/points', body);

export const fetchPointHistory = (cursor) =>
  useMock
    ? mockWallet.getPointHistory(cursor)
    : client.get('/me/points/history', { params: cursor ? { cursor } : {} });
