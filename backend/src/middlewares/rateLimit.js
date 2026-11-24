// 비용이 드는 API(AI 호출)용 간단한 메모리 제한. 서버가 여러 대가 되면 공용 저장소로 바꿔야 한다.
import { AppError } from '../utils/AppError.js';

export function rateLimit({ max, windowMs, name }) {
  const hits = new Map();
  return function limit(req, res, next) {
    const key = req.user?.id ?? req.ip;
    const now = Date.now();
    const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);
    if (recent.length >= max) {
      throw new AppError(429, 'TOO_MANY_REQUESTS', `${name} 요청이 너무 많아요. 잠시 후 다시 시도해 주세요.`);
    }
    recent.push(now);
    hits.set(key, recent);
    next();
  };
}
