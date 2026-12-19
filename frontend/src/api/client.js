// ★ 공용 파일 — axios 인스턴스는 이것 하나뿐이다. 컴포넌트에서 axios 를 직접 import 하지 마라.
//
// 응답 처리 규칙
//   성공 { success: true, data }        → data 만 resolve 한다. (api 함수는 client.get(...) 을 그대로 return)
//   실패 { success: false, error }      → ApiError 로 reject 한다. (error.code / error.message / error.status)
import axios from 'axios';
import { supabase } from '../lib/supabase.js';

// dev 에서는 vite 프록시(/api → 백엔드)를 타도록 경로만 쓰고, 빌드 결과물에서는 전체 주소를 쓴다.
const baseURL = import.meta.env.DEV
  ? '/api/v1'
  : import.meta.env.VITE_API_BASE_URL || '/api/v1';

export const client = axios.create({
  baseURL,
  timeout: 15_000,
});

client.interceptors.request.use(async (config) => {
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export class ApiError extends Error {
  constructor(code, message, status) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

client.interceptors.response.use(
  (response) => response.config.responseType === 'arraybuffer' || response.headers['content-type']?.includes('application/zip')
    ? response.data
    : response.data?.data,
  async (error) => {
    const request = error.config;
    if (error.response?.status === 401 && supabase && request && !request._authRetried) {
      request._authRetried = true;
      try {
        const { data } = await supabase.auth.refreshSession();
        const refreshedToken = data.session?.access_token;
        if (refreshedToken) {
          request.headers = request.headers || {};
          request.headers.Authorization = `Bearer ${refreshedToken}`;
          return client.request(request);
        }
      } catch { /* Keep the original 401 if the session cannot be refreshed. */ }
    }
    const body = error.response?.data;
    if (body?.success === false && body.error) {
      return Promise.reject(new ApiError(body.error.code, body.error.message, error.response.status));
    }
    return Promise.reject(
      new ApiError('NETWORK_ERROR', '서버에 연결할 수 없습니다.', error.response?.status ?? 0),
    );
  },
);
