// service_role 키로 만든 서버 전용 Supabase 클라이언트. RLS 를 무시한다.
// 테이블 쿼리(supabase.from(...))는 repositories/ 에서만 쓴다.
// 예외: middlewares/requireAuth.js 의 토큰 검증(supabase.auth.getUser).
import { createClient } from '@supabase/supabase-js';
import { env } from '../config/env.js';

const isConfigured =
  Boolean(env.supabaseUrl && env.supabaseServiceRoleKey) && !env.supabaseUrl.includes('<');

export const supabase = isConfigured
  ? createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
  : null;

if (!supabase) {
  console.warn(
    '[supabase] SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 가 비어 있습니다. DB·인증이 필요한 API 는 동작하지 않습니다.',
  );
}
