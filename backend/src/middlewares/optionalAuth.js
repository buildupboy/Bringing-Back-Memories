// 로그인하지 않아도 되는 라우트에 붙인다 (홈처럼 비로그인도 보이지만, 로그인하면 내 데이터가 섞이는 화면).
// 토큰이 있고 올바르면 req.user = { id, email }, 없거나 틀리면 req.user = null 로 그냥 통과한다.
import { supabase } from '../lib/supabase.js';

export async function optionalAuth(req, res, next) {
  req.user = null;
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  if (scheme === 'Bearer' && token && supabase) {
    const { data } = await supabase.auth.getUser(token);
    if (data?.user) req.user = { id: data.user.id, email: data.user.email };
  }
  next();
}
