// 로그인 · 회원가입 · 기본 정보 입력 화면이 같이 쓰는 조각들 (Y-08)
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase.js';

// 약관 — 필수 · 선택을 나눈다. 서버 constants/auth.js 의 TERMS 와 키를 맞춘다.
export const SIGNUP_TERMS = [
  { key: 'service', label: '[필수] 이용약관 동의', required: true },
  { key: 'privacy', label: '[필수] 개인정보 수집 · 이용 동의', required: true },
  { key: 'marketing', label: '[선택] 기념일 · 이벤트 소식 받기', required: false },
];

export const EMPTY_AGREEMENTS = { service: false, privacy: false, marketing: false };

export const requiredAgreed = (agree) => SIGNUP_TERMS.filter((t) => t.required).every((t) => agree[t.key]);

// 입력하는 대로 010-1234-5678 모양으로 맞춘다 (서버도 같은 형식으로 저장한다)
export function formatPhoneInput(value) {
  const d = value.replace(/\D/g, '').slice(0, 11);
  if (d.length < 4) return d;
  if (d.length < 8) return `${d.slice(0, 3)}-${d.slice(3)}`;
  if (d.length === 10) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
}

export const isPhoneLike = (value) => /^01[016789]\d{7,8}$/.test(value.replace(/\D/g, ''));

export function TermsAgreement({ agree, onChange }) {
  const allChecked = SIGNUP_TERMS.every((t) => agree[t.key]);
  return (
    <fieldset className="login__terms">
      <legend className="sr-only">약관 동의</legend>
      <label className="login__term login__term--all">
        <input
          type="checkbox"
          checked={allChecked}
          onChange={(e) => onChange({ service: e.target.checked, privacy: e.target.checked, marketing: e.target.checked })}
        />
        전체 동의
      </label>
      {SIGNUP_TERMS.map((t) => (
        <label key={t.key} className="login__term">
          <input type="checkbox" checked={agree[t.key]} onChange={(e) => onChange({ ...agree, [t.key]: e.target.checked })} />
          {t.label}
        </label>
      ))}
    </fieldset>
  );
}

// ── 카카오 · 구글 간편 로그인 ───────────────────────────────
// 처음 들어온 사람은 MY 에서 기본 정보 입력(/my/signup/complete)으로 넘어간다.
// 로고는 각 사 브랜드 가이드의 공식 모양 · 색을 따른다 (LoginPage.css 의 --brand-* 참고).

function KakaoLogo() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M12 3.2C6.7 3.2 2.4 6.6 2.4 10.8c0 2.7 1.8 5.1 4.5 6.4-.2.7-.7 2.6-.8 3-.1.5.2.5.4.4.2-.1 2.6-1.8 3.7-2.5.6.1 1.2.1 1.8.1 5.3 0 9.6-3.4 9.6-7.5S17.3 3.2 12 3.2z"
      />
    </svg>
  );
}

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true" focusable="false">
      <path className="g-red" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
      <path className="g-blue" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 7.2-10.4 7.2-17.6z" />
      <path className="g-yellow" d="M10.5 28.6c-.5-1.5-.8-3-.8-4.6s.3-3.1.8-4.6l-8-6.2C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.9-6.2z" />
      <path className="g-green" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-8 6.2C6.5 42.6 14.6 48 24 48z" />
    </svg>
  );
}

const SOCIALS = [
  { provider: 'kakao', label: '카카오', Logo: KakaoLogo },
  { provider: 'google', label: 'Google', Logo: GoogleLogo },
];

// Supabase 프로젝트에서 켜진 로그인 방법 (공개 설정 API). 꺼진 걸 누르면 오류 페이지 대신 안내만 띄운다.
let providersPromise = null;
function fetchEnabledProviders() {
  if (!providersPromise) {
    const url = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '');
    providersPromise = fetch(`${url}/auth/v1/settings`, { headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY } })
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => s?.external ?? null)
      .catch(() => null); // 확인 못 하면 막지 않는다
  }
  return providersPromise;
}

export function SocialLoginButtons({ onError, caption = '간편 로그인' }) {
  const [enabled, setEnabled] = useState(null); // null = 아직 모름 → 막지 않음
  useEffect(() => {
    let alive = true;
    fetchEnabledProviders().then((ext) => alive && setEnabled(ext));
    return () => {
      alive = false;
    };
  }, []);

  const start = async (provider, label) => {
    onError?.(null);
    if (enabled && enabled[provider] === false) {
      onError?.(`${label} 로그인은 아직 준비 중이에요. 이메일로 로그인해 주세요.`);
      return;
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/my` },
    });
    if (error) onError?.(`${label} 로그인을 시작하지 못했어요. 잠시 뒤 다시 시도해 주세요.`);
  };

  return (
    <div className="login__social">
      <p className="login__divider">
        <span>{caption}</span>
      </p>
      <div className="login__logos">
        {SOCIALS.map(({ provider, label, Logo }) => {
          const off = enabled && enabled[provider] === false;
          return (
            <button
              key={provider}
              type="button"
              className={`login__logo login__logo--${provider}${off ? ' is-off' : ''}`}
              onClick={() => start(provider, label)}
              aria-label={`${label}로 로그인${off ? ' (준비 중)' : ''}`}
              title={`${label}로 로그인`}
            >
              <Logo />
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function DemoModeNotice({ title }) {
  return (
    <div className="notice" role="status">
      <p>
        <b>시연 모드예요.</b> Supabase 설정(frontend/.env)이 비어 있어서 {title} 없이 시연용 계정으로 동작하고 있어요.
      </p>
    </div>
  );
}
