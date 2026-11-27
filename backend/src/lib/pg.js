// PG(결제대행) 클라이언트 — 지금은 목업. 실제 PG 연동은 아직 하지 않는다.
//
// 보안 원칙
//   - 카드 번호 · CVC 는 우리 서버와 DB 를 절대 거치지 않는다. 카드 입력은 PG 결제창이 받는다.
//   - 우리는 PG 가 발급한 빌링키만 저장하고, 화면에는 PG 가 알려준 끝 4자리만 보여준다.
//   - 카드사 · 끝 4자리 같은 표시 정보도 클라이언트가 보낸 값을 믿지 않고 PG 에 빌링키로 다시 조회한다.
//
// TODO(결제 파트): 실제 PG(토스페이먼츠 · 포트원 등) 연동
//   1. 프론트: PG SDK 로 카드 등록창을 띄우고 authKey 를 받는다
//   2. 서버: authKey + PG 시크릿 키(backend/.env 의 PG_SECRET_KEY, 커밋 금지)로 빌링키 발급 API 호출
//   3. 서버: 발급 응답의 카드사 · 마스킹 번호만 저장
import { createHash, randomBytes } from 'node:crypto';
import { AppError } from '../utils/AppError.js';

const MOCK_KEY = /^mock_bk_[0-9a-f]{16,64}$/;
const CARD_BRANDS = ['신한카드', '국민카드', '현대카드', '삼성카드', '우리카드'];

// 빌링키로 PG 에 결제 수단 정보를 조회한다 (목업: 키에서 결정적으로 만들어 낸다)
export async function getBillingKeyInfo(provider, billingKey) {
  if (typeof billingKey !== 'string' || !MOCK_KEY.test(billingKey)) {
    throw new AppError(400, 'INVALID_BILLING_KEY', '결제 수단 등록 정보가 올바르지 않아요. 다시 등록해 주세요.');
  }
  const digest = createHash('sha256').update(billingKey).digest();
  if (provider === 'card') {
    const year = 27 + (digest[2] % 5);
    const month = String((digest[3] % 12) + 1).padStart(2, '0');
    return {
      provider,
      displayName: CARD_BRANDS[digest[0] % CARD_BRANDS.length],
      last4: String(digest.readUInt16BE(4) % 10000).padStart(4, '0'),
      cardType: digest[1] % 4 === 0 ? '법인' : '개인',
      expiry: `${month}/${year}`,
    };
  }
  return {
    provider,
    displayName: provider === 'kakaopay' ? '카카오페이' : '토스페이',
    last4: null,
    cardType: null,
    expiry: null,
  };
}

// 빌링키 해지 (목업: 아무 것도 하지 않는다)
export async function revokeBillingKey() {
  return true;
}

// 빌링키로 결제 승인 (목업: 항상 승인).
// TODO(결제 파트): 실제 PG 의 빌링 결제 승인 API 호출. 금액은 서버가 계산한 값만 보낸다.
//   실패 응답(잔액 부족 · 한도 초과 등)은 PAYMENT_DECLINED 로 바꿔 던진다.
export async function chargeBillingKey({ billingKey, amount, orderName }) {
  if (typeof billingKey !== 'string' || !MOCK_KEY.test(billingKey)) {
    throw new AppError(400, 'INVALID_BILLING_KEY', '결제 수단을 다시 등록해 주세요.');
  }
  if (!Number.isInteger(amount) || amount <= 0) throw new AppError(400, 'INVALID_AMOUNT', '결제 금액이 올바르지 않아요.');
  return {
    paymentKey: `mock_pay_${randomBytes(12).toString('hex')}`,
    approvedAt: new Date().toISOString(),
    amount,
    orderName,
  };
}
