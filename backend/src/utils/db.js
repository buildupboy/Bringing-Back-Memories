// supabase 응답 { data, error, count } 에서 에러를 AppError 로 바꾼다. repository 에서만 쓴다.
import { AppError } from './AppError.js';

export function unwrap({ data, error }) {
  if (error) throw new AppError(500, 'DB_ERROR', error.message);
  return data;
}

export function unwrapCount({ count, error }) {
  if (error) throw new AppError(500, 'DB_ERROR', error.message);
  return count ?? 0;
}
