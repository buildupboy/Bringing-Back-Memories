// 배송지 관리 — MY › 배송지 관리, 결제 화면의 배송지 선택이 같이 쓴다.
//   첫 배송지는 자동으로 기본 배송지. 기본을 지우면 다음 배송지가 기본이 된다.
import * as shippingAddressRepository from '../repositories/shippingAddress.repository.js';
import * as userAccountRepository from '../repositories/userAccount.repository.js';
import { AppError } from '../utils/AppError.js';
import { bool, pick, str } from '../utils/validate.js';
import { phoneField } from './auth.service.js';

export const ADDRESS_LIMIT = 10;
export const ADDRESS_LABEL_PRESETS = ['우리 집', '부모님 댁', '직장'];
export const MEMO_MAX = 50;

const toAddress = (a) => ({
  id: a.id,
  label: a.label,
  name: a.recipient_name,
  phone: a.recipient_phone,
  address: a.address,
  addressDetail: a.address_detail,
  memo: a.delivery_memo,
  isDefault: a.is_default,
});

// 결제 · 배송지 저장 공통 검증 (받는 분 · 휴대폰 · 주소는 필수)
export function parseShipping(value) {
  const s = value && typeof value === 'object' ? value : {};
  return {
    name: str(s.name, '받는 분', { max: 20 }),
    phone: phoneField(s.phone),
    address: str(s.address, '주소', { min: 5, max: 120 }),
    addressDetail: str(s.addressDetail, '상세 주소', { max: 60, optional: true }) ?? '',
    memo: str(s.memo, '배송 요청사항', { max: MEMO_MAX, optional: true }) ?? '',
  };
}

const labelField = (v) => str(v, '배송지 이름', { max: 12, optional: true }) ?? '';

async function getOwned(userId, id) {
  const row = await shippingAddressRepository.findById(id);
  if (!row || row.user_id !== userId) throw new AppError(404, 'ADDRESS_NOT_FOUND', '배송지를 찾을 수 없어요.');
  return row;
}

export async function listAddresses(userId) {
  return (await shippingAddressRepository.findAllByUser(userId)).map(toAddress);
}

// POST /my/addresses { label, name, phone, address, addressDetail, memo, isDefault }
//   email: 로그인한 계정 이메일 — public.users 행이 없으면 만들 때 쓴다 (FK)
export async function addAddress(userId, body = {}, { email = null } = {}) {
  const existing = await shippingAddressRepository.findAllByUser(userId);
  if (existing.length >= ADDRESS_LIMIT) {
    throw new AppError(400, 'ADDRESS_LIMIT', `배송지는 ${ADDRESS_LIMIT}개까지 저장할 수 있어요.`);
  }
  const s = parseShipping(body);
  const makeDefault = existing.length === 0 || bool(body.isDefault ?? false, '기본 배송지') === true;
  await userAccountRepository.ensureRow({ id: userId, email });
  if (makeDefault) await clearDefault(existing);
  const created = await shippingAddressRepository.insert({
    user_id: userId,
    label: labelField(body.label),
    recipient_name: s.name,
    recipient_phone: s.phone,
    address: s.address,
    address_detail: s.addressDetail,
    delivery_memo: s.memo,
    is_default: makeDefault,
  });
  return toAddress(created);
}

// PATCH /my/addresses/:id — 보낸 칸만 바꾼다
export async function updateAddress(userId, id, body = {}) {
  const row = await getOwned(userId, id);
  const patch = pick(body, ['label', 'name', 'phone', 'address', 'addressDetail', 'memo']);
  const merged = parseShipping({
    name: patch.name ?? row.recipient_name,
    phone: patch.phone ?? row.recipient_phone,
    address: patch.address ?? row.address,
    addressDetail: 'addressDetail' in patch ? patch.addressDetail : row.address_detail,
    memo: 'memo' in patch ? patch.memo : row.delivery_memo,
  });
  const updated = await shippingAddressRepository.update(row.id, {
    label: 'label' in patch ? labelField(patch.label) : row.label,
    recipient_name: merged.name,
    recipient_phone: merged.phone,
    address: merged.address,
    address_detail: merged.addressDetail,
    delivery_memo: merged.memo,
  });
  return toAddress(updated);
}

async function clearDefault(rows) {
  for (const r of rows) if (r.is_default) await shippingAddressRepository.update(r.id, { is_default: false });
}

// PATCH /my/addresses/:id/default
export async function setDefaultAddress(userId, id) {
  const row = await getOwned(userId, id);
  await clearDefault(await shippingAddressRepository.findAllByUser(userId));
  await shippingAddressRepository.update(row.id, { is_default: true });
  return listAddresses(userId);
}

// DELETE /my/addresses/:id — 기본이면 가장 최근 배송지가 기본을 이어받는다
export async function removeAddress(userId, id) {
  const row = await getOwned(userId, id);
  await shippingAddressRepository.remove(row.id);
  if (row.is_default) {
    const next = (await shippingAddressRepository.findAllByUser(userId))[0];
    if (next) await shippingAddressRepository.update(next.id, { is_default: true });
  }
  return listAddresses(userId);
}

// 결제가 끝난 뒤: 저장된 배송지가 하나도 없으면 이번 주소를 기본 배송지로 저장해 둔다
export async function rememberIfFirst(userId, shipping, { email = null } = {}) {
  const existing = await shippingAddressRepository.findAllByUser(userId);
  if (existing.length > 0) return null;
  return addAddress(userId, { ...shipping, label: '' }, { email });
}
