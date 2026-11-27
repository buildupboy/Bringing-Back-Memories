// Supabase(PostgREST) 오류 → AppError. repositories 안에서만 쓴다.
//   Postgres 오류 코드: 23505 중복 · 23514 CHECK 위반 · 23503 FK 위반
import { AppError } from '../utils/AppError.js';

export function toAppError(error, { conflict = '이미 있는 값이에요.', invalid = '입력 값을 확인해 주세요.' } = {}) {
  if (!error) return null;
  if (error.code === '23505') return new AppError(409, 'CONFLICT', conflict);
  if (error.code === '23514' || error.code === '22P02') return new AppError(400, 'INVALID_INPUT', invalid);
  console.error('[supabase]', error.code, error.message);
  return new AppError(500, 'DB_ERROR', '저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
}

// { data, error } 를 받아 오류면 던지고, 아니면 data 를 돌려준다
export function unwrap({ data, error }, messages) {
  if (error) throw toAppError(error, messages);
  return data;
}
