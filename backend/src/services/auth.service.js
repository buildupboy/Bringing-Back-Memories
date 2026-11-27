// 회원가입 · 기본 정보 (노션 Y-08 로그인 · 회원가입)
//
// - 이메일 가입은 서버가 Supabase 관리자 API 로 "이미 인증된" 계정을 만든다 → 확인 메일 없이 바로 로그인
// - 소셜(카카오 · 구글) 첫 로그인은 기본 정보 · 약관 동의가 비어 있다 → completeProfile 로 채운다
// - 약관 동의 시각은 서버 시각으로 찍는다 (프론트 값을 믿지 않는다)
import { NAME_MAX, PASSWORD_MAX, PASSWORD_MIN, PHONE_PATTERN, SIGNUP_RATE_LIMIT, TERMS } from '../constants/auth.js';
import * as userAccountRepository from '../repositories/userAccount.repository.js';
import * as userProfileRepository from '../repositories/userProfile.repository.js';
import { AppError } from '../utils/AppError.js';
import { createLimiter } from '../utils/rateLimit.js';
import { bool, str } from '../utils/validate.js';

const invalid = (message) => new AppError(400, 'INVALID_INPUT', message);

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function emailField(value) {
  const email = str(value, '이메일', { max: 254 }).toLowerCase();
  if (!EMAIL_PATTERN.test(email)) throw invalid('이메일 형식이 올바르지 않아요.');
  return email;
}

function passwordField(value) {
  if (typeof value !== 'string' || value.length === 0) throw invalid('비밀번호를 입력해 주세요.');
  if (value.length < PASSWORD_MIN) throw invalid(`비밀번호는 ${PASSWORD_MIN}자 이상으로 정해 주세요.`);
  if (value.length > PASSWORD_MAX) throw invalid(`비밀번호는 ${PASSWORD_MAX}자 이하로 정해 주세요.`);
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) throw invalid('비밀번호에 영문과 숫자를 함께 넣어 주세요.');
  return value;
}

export function nameField(value) {
  return str(value, '이름', { max: NAME_MAX });
}

// 저장은 010-1234-5678 형식으로 통일한다
export function phoneField(value) {
  const raw = str(value, '휴대폰 번호', { max: 20 });
  const digits = raw.replace(/[\s-]/g, '');
  if (!PHONE_PATTERN.test(digits)) throw invalid('휴대폰 번호를 확인해 주세요. 예) 010-1234-5678');
  return digits.length === 11
    ? `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`
    : `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
}

// 필수 약관에 모두 동의했는지 검사하고, 동의 기록을 만든다
function agreementsField(value) {
  const agreements = value && typeof value === 'object' ? value : {};
  const missing = Object.entries(TERMS)
    .filter(([key, term]) => term.required && agreements[key] !== true)
    .map(([, term]) => term.label);
  if (missing.length) {
    throw new AppError(400, 'TERMS_REQUIRED', `필수 약관(${missing.join(', ')})에 동의해 주세요.`);
  }
  return { marketing: bool(agreements.marketing ?? false, '마케팅 수신 동의') };
}

// 가입 · 첫 소셜 로그인에서 받는 기본 정보 전체
export function buildProfile(body = {}, now = new Date().toISOString()) {
  const { marketing } = agreementsField(body.agreements);
  return {
    name: nameField(body.name),
    phone: phoneField(body.phone),
    termsAgreedAt: now,
    privacyAgreedAt: now,
    marketingAgreed: marketing,
    marketingAgreedAt: marketing ? now : null,
    completedAt: now,
  };
}

export const isProfileComplete = (profile) => Boolean(profile?.completedAt && profile?.termsAgreedAt && profile?.name);

const signupLimiter = createLimiter({
  windowMs: SIGNUP_RATE_LIMIT.WINDOW_MS,
  max: SIGNUP_RATE_LIMIT.MAX,
  code: 'TOO_MANY_SIGNUPS',
  message: '가입 시도가 너무 많아요. 10분 뒤 다시 시도해 주세요.',
});

// POST /auth/signup
export async function signup(body = {}, { ip } = {}) {
  if (!userProfileRepository.isAuthAvailable()) {
    throw new AppError(503, 'AUTH_NOT_CONFIGURED', '지금은 시연 모드라 가입할 수 없어요. (서버 Supabase 설정 필요)');
  }
  const email = emailField(body.email);
  const password = passwordField(body.password);
  const profile = buildProfile(body);
  signupLimiter.hit(ip); // 계정을 실제로 만들기 직전에만 센다
  const user = await userProfileRepository.createConfirmedUser({ email, password, profile });
  // public.users(통합본 01) 행도 만든다 — 다른 테이블이 users(id) 를 FK 로 가리킨다
  await userAccountRepository.upsertProfile({ id: user.id, email: user.email, name: profile.name, phone: profile.phone });
  return { email: user.email };
}
