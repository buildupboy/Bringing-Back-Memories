// 요청 값 검증 헬퍼. 실패하면 400 INVALID_INPUT 을 던진다. (service 에서 쓴다)
import { AppError } from './AppError.js';

const invalid = (message) => new AppError(400, 'INVALID_INPUT', message);

export function str(value, field, { min = 1, max = 200, optional = false } = {}) {
  if (value === undefined || value === null || value === '') {
    if (optional) return null;
    throw invalid(`${field}을(를) 입력해 주세요.`);
  }
  if (typeof value !== 'string') throw invalid(`${field} 형식이 올바르지 않습니다.`);
  const trimmed = value.trim();
  if (trimmed.length < min) throw invalid(`${field}을(를) 입력해 주세요.`);
  if (trimmed.length > max) throw invalid(`${field}은(는) ${max}자 이하로 입력해 주세요.`);
  return trimmed;
}

export function int(value, field, { min = -Infinity, max = Infinity, optional = false } = {}) {
  if (value === undefined || value === null || value === '') {
    if (optional) return null;
    throw invalid(`${field}을(를) 입력해 주세요.`);
  }
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) throw invalid(`${field} 값이 올바르지 않습니다.`);
  return n;
}

export function bool(value, field, { optional = false } = {}) {
  if (value === undefined || value === null) {
    if (optional) return null;
    throw invalid(`${field} 값이 필요합니다.`);
  }
  if (typeof value !== 'boolean') throw invalid(`${field} 값이 올바르지 않습니다.`);
  return value;
}

export function oneOf(value, field, allowed, { optional = false } = {}) {
  if (value === undefined || value === null || value === '') {
    if (optional) return null;
    throw invalid(`${field}을(를) 선택해 주세요.`);
  }
  if (!allowed.includes(value)) throw invalid(`${field} 값이 올바르지 않습니다.`);
  return value;
}

export function intArray(value, field, { min = -Infinity, max = Infinity, optional = false } = {}) {
  if (value === undefined || value === null) {
    if (optional) return [];
    throw invalid(`${field}을(를) 선택해 주세요.`);
  }
  if (!Array.isArray(value)) throw invalid(`${field} 형식이 올바르지 않습니다.`);
  const list = [...new Set(value.map((v) => int(v, field, { min, max })))];
  return list.sort((a, b) => a - b);
}

// 보낸 객체에서 허용된 키만 남긴다 (PATCH 용)
export function pick(body, keys) {
  const out = {};
  for (const key of keys) if (body && Object.hasOwn(body, key)) out[key] = body[key];
  return out;
}

// ── uuid (홈 · 장바구니) ──
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (value) => typeof value === 'string' && UUID.test(value);

// uuid 가 아니면 DB 까지 가지 않고 바로 404 (Postgres 가 형식 오류를 500 으로 내지 않게)
export function assertUuid(value, notFoundCode, message) {
  if (!isUuid(value)) throw new AppError(404, notFoundCode, message);
}
