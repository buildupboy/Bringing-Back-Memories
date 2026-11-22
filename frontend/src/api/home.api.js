import { client } from './client.js';

// react-query 키는 도메인별로 여기서 관리한다. 컴포넌트에서 문자열 배열을 직접 쓰지 마라.
export const homeKeys = {
  all: ['home'],
  summary: () => [...homeKeys.all, 'summary'],
};

// GET /api/v1/home/summary
export function fetchHomeSummary() {
  return client.get('/home/summary');
}
