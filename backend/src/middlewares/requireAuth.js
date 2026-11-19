// 인증이 필요한 라우트에 붙인다:  router.get('/me', requireAuth, myController.getMe)
// 통과하면 req.user = { id, email } 이 들어간다.
// ⚠ req.query.userId / req.body.userId 는 절대 신뢰하지 마라. 항상 req.user.id 를 쓴다.
import { supabase } from '../lib/supabase.js';
import { AppError } from '../utils/AppError.js';

export async function requireAuth(req, res, next) {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new AppError(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
  }

  if (!supabase) {
    throw new AppError(500, 'SUPABASE_NOT_CONFIGURED', '서버에 Supabase 설정이 없습니다.');
  }

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) {
    throw new AppError(401, 'INVALID_TOKEN', '세션이 만료되었거나 올바르지 않습니다.');
  }

  req.user = { id: data.user.id, email: data.user.email };
  next();
}
