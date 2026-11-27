// 지갑 · 결제 수단 (Y-09) + 기념일 자동 결제 설정
//   이 화면의 목적은 카드 목록 관리가 아니라 기념일 자동 배달(A-01)이 「확인하고 결제만」으로 끝나게 하는 것.
//   자동 결제는 「제안 → 고객 확인 → 결제」. 확인 없이 돈이 빠지는 일은 없다.
import { AUTO_PAY, PAYMENT_PROVIDERS } from '../constants/wallet.js';
import { getBillingKeyInfo, revokeBillingKey } from '../lib/pg.js';
import * as paymentMethodRepository from '../repositories/paymentMethod.repository.js';
import * as walletSettingRepository from '../repositories/walletSetting.repository.js';
import { AppError } from '../utils/AppError.js';
import { bool, int, oneOf } from '../utils/validate.js';

// 빌링키는 절대 응답에 싣지 않는다
export const toMethod = (m) => ({
  id: m.id,
  provider: m.provider,
  providerLabel: PAYMENT_PROVIDERS[m.provider]?.label ?? m.provider,
  displayName: m.display_name,
  last4: m.last4,
  cardType: m.card_type,
  expiry: m.expiry,
  isDefault: m.is_default,
  createdAt: m.created_at,
});

// 주문 · 영수증에 남기는 결제 수단 이름 (끝 4자리까지만)
export const methodLabel = (m) => (m.last4 ? `${m.display_name} ····${m.last4}` : m.display_name);

export async function getOwnedMethod(userId, id) {
  const method = await paymentMethodRepository.findById(id);
  if (!method || method.user_id !== userId) {
    throw new AppError(404, 'PAYMENT_METHOD_NOT_FOUND', '결제 수단을 찾을 수 없어요.');
  }
  return method;
}

export async function listPaymentMethods(userId) {
  const [methods, setting] = await Promise.all([
    paymentMethodRepository.findAllByUser(userId),
    walletSettingRepository.findByUser(userId),
  ]);
  return {
    items: methods.map(toMethod),
    autoPayEnabled: setting.auto_pay_enabled, // 기본 수단 카드에 「기념일 자동 배달 결제에 이 수단을 씁니다」
  };
}

// 카드 번호 · CVC 처럼 생긴 값이 요청에 섞여 오면 저장하지 않고 거절한다
const SENSITIVE_KEY = /card.?(number|no|num)|^number$|cvc|cvv|password|pin/i;

export async function addPaymentMethod(userId, body = {}) {
  if (Object.keys(body).some((k) => SENSITIVE_KEY.test(k))) {
    throw new AppError(400, 'SENSITIVE_FIELD_REJECTED', '카드 번호 · CVC 는 우리 서버로 보내지 않아요. PG 결제창에서 등록해 주세요.');
  }
  const provider = oneOf(body.provider, '결제 수단 종류', Object.keys(PAYMENT_PROVIDERS));
  // 표시 정보(카드사 · 끝 4자리)는 클라이언트 값을 믿지 않고 PG 에 빌링키로 조회한다
  const info = await getBillingKeyInfo(provider, body.billingKey);

  const existing = await paymentMethodRepository.findAllByUser(userId);
  if (existing.length >= 10) throw new AppError(400, 'PAYMENT_METHOD_LIMIT', '결제 수단은 10개까지 등록할 수 있어요.');
  if (provider !== 'card' && existing.some((m) => m.provider === provider)) {
    throw new AppError(409, 'PAYMENT_METHOD_DUPLICATE', `${info.displayName}는 이미 연결돼 있어요.`);
  }

  const created = await paymentMethodRepository.insert({
    user_id: userId,
    provider,
    billing_key: body.billingKey,
    display_name: info.displayName,
    last4: info.last4,
    card_type: info.cardType,
    expiry: info.expiry,
    is_default: existing.length === 0, // 첫 등록이면 자동으로 기본 수단
  });
  return toMethod(created);
}

export async function setDefaultPaymentMethod(userId, id) {
  await getOwnedMethod(userId, id);
  for (const m of await paymentMethodRepository.findAllByUser(userId)) {
    if (m.is_default !== (m.id === id)) await paymentMethodRepository.update(m.id, { is_default: m.id === id });
  }
  return listPaymentMethods(userId);
}

export async function removePaymentMethod(userId, id) {
  const method = await getOwnedMethod(userId, id);
  await revokeBillingKey(method.billing_key);
  await paymentMethodRepository.remove(id);

  const rest = await paymentMethodRepository.findAllByUser(userId);
  if (method.is_default && rest.length > 0) {
    await paymentMethodRepository.update(rest[0].id, { is_default: true });
  }
  // 결제 수단이 하나도 없으면 자동 결제도 끈다 (제안을 띄워도 결제로 이어질 수 없다)
  if (rest.length === 0) {
    const setting = await walletSettingRepository.findByUser(userId);
    await walletSettingRepository.update(setting.id, { auto_pay_enabled: false });
  }
  return listPaymentMethods(userId);
}

// ── 기념일 자동 결제 ─────────────────────────────────────────
export async function getAutoPay(userId) {
  const [setting, methods] = await Promise.all([
    walletSettingRepository.findByUser(userId),
    paymentMethodRepository.findAllByUser(userId),
  ]);
  const def = methods.find((m) => m.is_default);
  return {
    enabled: setting.auto_pay_enabled,
    limitAmount: setting.auto_pay_limit,
    limitOptions: AUTO_PAY.LIMIT_OPTIONS,
    minLimit: AUTO_PAY.MIN_LIMIT,
    maxLimit: AUTO_PAY.MAX_LIMIT,
    proposalDaysBefore: AUTO_PAY.PROPOSAL_DAYS_BEFORE,
    requiresConfirmation: true, // 확인 버튼을 누르기 전에는 결제되지 않는다
    defaultMethod: def ? toMethod(def) : null,
  };
}

export async function updateAutoPay(userId, body = {}) {
  const setting = await walletSettingRepository.findByUser(userId);
  const patch = {};
  if (body.enabled !== undefined) {
    patch.auto_pay_enabled = bool(body.enabled, '자동 결제');
    if (patch.auto_pay_enabled) {
      const methods = await paymentMethodRepository.findAllByUser(userId);
      if (!methods.some((m) => m.is_default)) {
        throw new AppError(409, 'PAYMENT_METHOD_REQUIRED', '결제 수단을 먼저 등록해 주세요.');
      }
    }
  }
  if (body.limitAmount !== undefined) {
    const limit = int(body.limitAmount, '1회 결제 한도', { min: AUTO_PAY.MIN_LIMIT, max: AUTO_PAY.MAX_LIMIT });
    if (limit % 1000 !== 0) throw new AppError(400, 'INVALID_INPUT', '1회 결제 한도는 1,000원 단위로 정해 주세요.');
    patch.auto_pay_limit = limit;
  }
  await walletSettingRepository.update(setting.id, patch);
  return getAutoPay(userId);
}
