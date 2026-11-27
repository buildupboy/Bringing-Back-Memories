import { client } from './client.js';

// 이메일 회원가입 — 서버가 확인 메일 없이 바로 로그인할 수 있는 계정을 만든다.
//   body: { email, password, name, phone, agreements: { service, privacy, marketing } }
//   성공 후 프론트가 supabase.auth.signInWithPassword 로 로그인한다.
export function signup(body) {
  return client.post('/auth/signup', body);
}
