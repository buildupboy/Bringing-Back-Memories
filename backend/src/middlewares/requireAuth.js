// 인증이 필요한 라우트에 붙인다:  router.get('/me', requireAuth, myController.getMe)
// 통과하면 req.user = { id, email, provider, profile, socialName } 이 들어간다. (보통은 id 만 쓰면 된다)
// ⚠ req.query.userId / req.body.userId 는 절대 신뢰하지 마라. 항상 req.user.id 를 쓴다.
import { DEMO_USER, isDemoMode } from '../lib/demo.js';
import { supabase } from '../lib/supabase.js';
import { AppError } from '../utils/AppError.js';

export async function requireAuth(req, res, next) {
  // 시연(데모) 모드: Supabase 가 설정되지 않은 개발 환경에서는 시연용 사용자로 통과시킨다.
  // 운영(NODE_ENV=production)에서는 isDemoMode 가 항상 false 다.
  if (isDemoMode) {
    req.user = { ...DEMO_USER };
    return next();
  }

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

  const { app_metadata: appMeta = {}, user_metadata: userMeta = {} } = data.user;
  req.user = {
    id: data.user.id,
    email: data.user.email,
    provider: appMeta.provider ?? 'email', //              email | kakao | google
    profile: appMeta.re_profile ?? null, //               서버만 쓰는 기본 정보 (repositories/userProfile)
    socialName: userMeta.full_name ?? userMeta.name ?? null, // 소셜 로그인이 알려 준 이름 (첫 입력 기본값용)
  };
  next();
}
