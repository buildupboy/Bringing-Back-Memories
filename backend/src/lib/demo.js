// 시연(데모) 모드.
//   Supabase 가 설정되지 않은 개발 환경에서는 로그인 없이 시연용 사용자로 동작한다.
//   운영(NODE_ENV=production)에서는 절대 켜지지 않는다.
import { env } from '../config/env.js';
import { supabase } from './supabase.js';

export const DEMO_USER = Object.freeze({
  id: '00000000-0000-4000-8000-000000000001',
  email: null,
  isDemo: true,
});

export const isDemoMode = !supabase && !env.isProd;
