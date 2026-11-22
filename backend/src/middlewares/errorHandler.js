// app.js 맨 마지막에 등록한다. 인자 4개가 있어야 Express 가 에러 핸들러로 인식한다.
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { fail } from '../utils/response.js';

export function notFound(req, res, next) {
  next(new AppError(404, 'NOT_FOUND', `${req.method} ${req.originalUrl} 경로가 없습니다.`));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return res.status(err.status).json(fail(err.code, err.message));
  }

  // express.json() 이 잘못된 JSON 바디를 받았을 때
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json(fail('INVALID_JSON', '요청 본문이 올바른 JSON 이 아닙니다.'));
  }

  console.error(err);
  res
    .status(500)
    .json(fail('INTERNAL_ERROR', env.isProd ? '서버 오류가 발생했습니다.' : err.message));
}
