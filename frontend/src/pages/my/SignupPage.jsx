// Y-08 회원가입 — 이메일 · 비밀번호 + 기본 정보(이름 · 휴대폰) + 약관 동의
//   서버(/auth/signup)가 확인 메일 없이 바로 쓸 수 있는 계정을 만들고, 이어서 바로 로그인한다.
//   카카오 · 구글로 시작하면 첫 로그인 뒤 /my/signup/complete 에서 같은 기본 정보를 받는다.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { signup } from '../../api/auth.api.js';
import PageHeader from '../../components/common/PageHeader.jsx';
import '../../components/common/ui.css';
import { supabase } from '../../lib/supabase.js';
import {
  DemoModeNotice,
  EMPTY_AGREEMENTS,
  formatPhoneInput,
  isPhoneLike,
  requiredAgreed,
  SocialLoginButtons,
  TermsAgreement,
} from './AuthParts.jsx';
import './LoginPage.css';

const PASSWORD_MIN = 8;

function passwordProblem(pw) {
  if (!pw) return null;
  if (pw.length < PASSWORD_MIN) return `${PASSWORD_MIN}자 이상으로 정해 주세요.`;
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return '영문과 숫자를 함께 넣어 주세요.';
  return null;
}

export default function SignupPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ email: '', password: '', passwordConfirm: '', name: '', phone: '' });
  const [agree, setAgree] = useState(EMPTY_AGREEMENTS);
  const [error, setError] = useState(null);
  const [socialError, setSocialError] = useState(null);
  const [pending, setPending] = useState(false);

  if (!supabase) {
    return (
      <section className="page">
        <PageHeader title="회원가입" backTo="/my" />
        <DemoModeNotice title="회원가입" />
      </section>
    );
  }

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: key === 'phone' ? formatPhoneInput(e.target.value) : e.target.value }));

  const pwProblem = passwordProblem(form.password);
  const confirmMismatch = form.passwordConfirm.length > 0 && form.password !== form.passwordConfirm;
  const phoneProblem = form.phone.length >= 12 && !isPhoneLike(form.phone) ? '휴대폰 번호를 확인해 주세요.' : null;
  const canSubmit =
    form.email.trim() &&
    form.password &&
    !pwProblem &&
    form.password === form.passwordConfirm &&
    form.name.trim() &&
    isPhoneLike(form.phone) &&
    requiredAgreed(agree) &&
    !pending;

  const submit = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    setPending(true);
    const email = form.email.trim();
    try {
      // 약관 동의 시각 · 번호 형식은 서버가 정한다 — 여기선 입력만 보낸다
      await signup({ email, password: form.password, name: form.name.trim(), phone: form.phone, agreements: agree });
    } catch (err) {
      setPending(false);
      return setError(err.message ?? '가입하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    }
    const { error: loginError } = await supabase.auth.signInWithPassword({ email, password: form.password });
    setPending(false);
    if (loginError) {
      // 계정은 만들어졌다 — 로그인 화면에서 다시 시도하게 한다
      return navigate('/my/login', { replace: true, state: { email, notice: '가입이 끝났어요. 로그인해 주세요.' } });
    }
    queryClient.invalidateQueries();
    navigate('/my', { replace: true });
  };

  return (
    <section className="page">
      <PageHeader title="회원가입" backTo="/my/login" />
      <p className="login__lead">
        반가워요.
        <br />
        우리 가족의 기억, 여기서 시작해요.
      </p>

      <form className="login__form" onSubmit={submit} noValidate>
        <h2 className="login__section">계정</h2>
        <label className="field">
          <span className="field__label">이메일</span>
          <input className="input" type="email" value={form.email} onChange={set('email')} autoComplete="email" required />
        </label>
        <label className="field">
          <span className="field__label">비밀번호</span>
          <input
            className="input"
            type="password"
            value={form.password}
            onChange={set('password')}
            autoComplete="new-password"
            aria-invalid={Boolean(pwProblem)}
            required
          />
          {pwProblem ? (
            <span className="field__error">{pwProblem}</span>
          ) : (
            <span className="field__hint">영문 · 숫자를 섞어 {PASSWORD_MIN}자 이상</span>
          )}
        </label>
        <label className="field">
          <span className="field__label">비밀번호 확인</span>
          <input
            className="input"
            type="password"
            value={form.passwordConfirm}
            onChange={set('passwordConfirm')}
            autoComplete="new-password"
            aria-invalid={confirmMismatch}
            required
          />
          {confirmMismatch && <span className="field__error">비밀번호가 서로 달라요.</span>}
        </label>

        <h2 className="login__section">기본 정보</h2>
        <label className="field">
          <span className="field__label">이름</span>
          <input className="input" value={form.name} onChange={set('name')} autoComplete="name" maxLength={20} required />
        </label>
        <label className="field">
          <span className="field__label">휴대폰 번호</span>
          <input
            className="input"
            type="tel"
            inputMode="numeric"
            placeholder="010-1234-5678"
            value={form.phone}
            onChange={set('phone')}
            autoComplete="tel"
            aria-invalid={Boolean(phoneProblem)}
            required
          />
          {phoneProblem ? (
            <span className="field__error">{phoneProblem}</span>
          ) : (
            <span className="field__hint">시안 도착 · 배송 소식을 알려드려요</span>
          )}
        </label>

        <TermsAgreement agree={agree} onChange={setAgree} />

        {error && (
          <p className="field__error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="btn btn--primary btn--block" disabled={!canSubmit}>
          {pending ? '가입하는 중…' : '가입하기'}
        </button>
      </form>

      <SocialLoginButtons onError={setSocialError} caption="카카오 · Google로 3초 만에 시작" />
      {socialError && (
        <p className="field__error login__social-error" role="alert">
          {socialError}
        </p>
      )}

      <Link to="/my/login" className="login__switch">
        이미 계정이 있어요. 로그인하기
      </Link>
    </section>
  );
}
