// 경로·바디 값 검사. 틀리면 AppError 를 던진다.
import { AppError } from './AppError.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (value) => typeof value === 'string' && UUID.test(value);

// uuid 가 아니면 DB 까지 가지 않고 바로 404 (Postgres 가 형식 오류를 500 으로 내지 않게)
export function assertUuid(value, notFoundCode, message) {
  if (!isUuid(value)) throw new AppError(404, notFoundCode, message);
}
