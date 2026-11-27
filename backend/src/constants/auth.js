// 회원가입 · 기본 정보 규칙 (노션 Y-08 · DB 통합본 01 users)

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72; // Supabase(bcrypt) 한계
export const NAME_MAX = 20;

// 약관 — 필수 · 선택을 나눈다. 화면 문구는 프론트 SIGNUP_TERMS 와 같게.
export const TERMS = Object.freeze({
  service: { required: true, label: '이용약관' },
  privacy: { required: true, label: '개인정보 수집 · 이용' },
  marketing: { required: false, label: '기념일 · 이벤트 소식 받기' },
});

// 휴대폰: 010-1234-5678 / 01012345678 둘 다 받는다
export const PHONE_PATTERN = /^01[016789]\d{7,8}$/;

// 가입 남용 막기 (IP 기준, 서버 메모리). 배포 시 공용 rate limiter 로 바꾼다.
export const SIGNUP_RATE_LIMIT = Object.freeze({ WINDOW_MS: 10 * 60 * 1000, MAX: 5 });

export const PROVIDER_LABEL = Object.freeze({
  email: '이메일',
  kakao: '카카오',
  google: 'Google',
  demo: '시연 계정',
});
