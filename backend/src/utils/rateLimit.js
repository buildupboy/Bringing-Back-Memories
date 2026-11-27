// 아주 단순한 키(IP 등) 기준 횟수 제한 (서버 메모리).
//   service 에서 "실제로 비싼 일을 하기 직전"에 hit() 한다.
//   (입력 오타로 막히지 않게, 검증을 통과한 요청만 센다)
//   TODO(배포): 서버가 여러 대가 되면 공용 저장소(예: Redis) 기반으로 바꾼다.
import { AppError } from './AppError.js';

export function createLimiter({ windowMs, max, code = 'TOO_MANY_REQUESTS', message = '잠시 뒤 다시 시도해 주세요.' }) {
  const hits = new Map(); // key → [timestamp, ...]

  return {
    hit(key = 'unknown') {
      const now = Date.now();
      const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
      if (recent.length >= max) {
        hits.set(key, recent);
        throw new AppError(429, code, message);
      }
      recent.push(now);
      hits.set(key, recent);
      if (hits.size > 5000) {
        for (const [k, list] of hits) if (!list.some((t) => now - t < windowMs)) hits.delete(k);
      }
    },
  };
}
