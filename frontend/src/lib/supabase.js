// 브라우저용 Supabase 클라이언트. anon(publishable) 키만 쓴다.
// 로그인/세션(supabase.auth)용이다. 데이터 조회는 백엔드 API(api/*.api.js)를 거친다.
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL ?? '';
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';

function isServiceRoleKey(key) {
  if (key.startsWith('sb_secret_')) return true;
  try {
    const payload = JSON.parse(atob(key.split('.')[1]));
    return payload.role === 'service_role';
  } catch {
    return false;
  }
}

if (anonKey && isServiceRoleKey(anonKey)) {
  throw new Error(
    '[supabase] VITE_SUPABASE_ANON_KEY 에 service_role(secret) 키가 들어 있습니다. 즉시 지우고 anon 키로 바꾸세요.',
  );
}

const isConfigured = Boolean(url && anonKey) && !url.includes('<');

export const supabase = isConfigured ? createClient(url, anonKey) : null;

if (!supabase) {
  console.warn('[supabase] VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY 가 비어 있어 로그인 기능이 꺼져 있습니다.');
}
