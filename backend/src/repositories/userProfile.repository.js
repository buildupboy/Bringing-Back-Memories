// 회원 계정 · 기본 정보 (이름 · 휴대폰 · 약관 동의)
//
// 저장 위치
//   Supabase 연결됨 → Supabase Auth 사용자의 app_metadata.re_profile
//     · app_metadata 는 service_role 키로만 쓸 수 있다 (브라우저에서 위조 불가)
//     · 카카오 · 구글이 로그인할 때마다 덮어쓰는 user_metadata 와 겹치지 않는다
//   시연 모드     → _mock/db.js 의 users.profile
//
// TODO(DB): public.users 테이블(DB 통합본 01: name · email · phone)이 생기면 이 파일 안쪽만 바꾼다.
//           약관 동의 시각은 users 에 컬럼이 없으니 팀과 위치를 정해야 한다.
import { supabase } from '../lib/supabase.js';
import { AppError } from '../utils/AppError.js';
import * as db from './_mock/db.js';

const PROFILE_KEY = 're_profile';

export const isAuthAvailable = () => Boolean(supabase);

// 이메일 인증 메일 없이 바로 로그인할 수 있는 계정을 만든다.
export async function createConfirmedUser({ email, password, profile }) {
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { [PROFILE_KEY]: profile },
  });
  if (error) {
    if (error.code === 'email_exists' || /already been registered/i.test(error.message)) {
      throw new AppError(409, 'EMAIL_TAKEN', '이미 가입된 이메일이에요. 로그인해 주세요.');
    }
    if (error.code === 'weak_password') {
      throw new AppError(400, 'WEAK_PASSWORD', '비밀번호가 너무 단순해요. 다른 비밀번호를 써 주세요.');
    }
    if (error.code === 'email_address_invalid' || error.code === 'validation_failed') {
      throw new AppError(400, 'INVALID_INPUT', '이메일 형식이 올바르지 않아요.');
    }
    throw new AppError(502, 'AUTH_PROVIDER_ERROR', '가입을 처리하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
  }
  return { id: data.user.id, email: data.user.email };
}

// requireAuth 가 이미 읽어 온 값(req.user.profile)이 있으면 그걸 쓰고, 시연 모드면 mock 에서 읽는다.
export async function findByUser(user) {
  if (!supabase) {
    db.ensureSeed(user.id);
    return db.findById('users', user.id)?.profile ?? null;
  }
  return user.profile ?? null;
}

export async function save(userId, profile) {
  if (!supabase) {
    db.ensureSeed(userId);
    db.update('users', userId, { profile });
    return profile;
  }
  // app_metadata 는 최상위 키 단위로 합쳐진다 → provider 등 기존 값은 그대로 남는다
  const { error } = await supabase.auth.admin.updateUserById(userId, {
    app_metadata: { [PROFILE_KEY]: profile },
  });
  if (error) {
    throw new AppError(502, 'AUTH_PROVIDER_ERROR', '정보를 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
  }
  return profile;
}

export { PROFILE_KEY };
