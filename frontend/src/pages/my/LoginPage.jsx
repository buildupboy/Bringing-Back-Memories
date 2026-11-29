// Y-08 로그인 — 소셜 + 이메일. 회원가입은 /my/signup 으로 분리했다.
//   비회원도 상품 둘러보기까지는 가능, 제작 시작부터 로그인.
//   세션은 Supabase Auth 가 관리하고, api/client.js 가 토큰을 자동으로 붙인다.
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import PageHeader from '../../components/common/PageHeader.jsx';
import '../../components/common/ui.css';
import { supabase } from '../../lib/supabase.js';
import { DemoModeNotice, SocialLoginButtons } from './AuthParts.jsx';
import './LoginPage.css';

const AUTH_ERRORS = {
  'Invalid login credentials': '이메일 또는 비밀번호가 맞지 않아요.',
  'Email not confirmed': '아직 사용할 수 없는 계정이에요. 고객센터로 문의해 주세요.',
};

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState(location.state?.email ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [socialError, setSocialError] = useState(null);
  const [pending, setPending] = useState(false);

  if (!supabase) {
    return (
      <section className="page">
        <PageHeader title="로그인" backTo="/my" />
        <DemoModeNotice title="로그인" />
        <Link to="/my" className="btn btn--plain btn--sm">
          MY로 돌아가기
        </Link>
      </section>
    );
  }

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setPending(true);
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setPending(false);
    if (err) return setError(AUTH_ERRORS[err.message] ?? '로그인하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    queryClient.invalidateQueries();
    // 결제하기 등에서 로그인하러 왔으면 그 화면으로 돌려보낸다 (앱 안 경로만)
    const from = location.state?.from;
    navigate(typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/my', { replace: true });
  };

  return (
    <section className="page">
      <PageHeader title="로그인" backTo={typeof location.state?.from === 'string' && location.state.from.startsWith('/') && !location.state.from.startsWith('//') ? location.state.from : '/my'} />
      <p className="login__lead">
        잊고 지낸 기억을,
        <br />
        다시 손에 잡히는 책으로.
      </p>

      {location.state?.notice && (
        <p className="notice notice--ok text-sm" role="status">
          {location.state.notice}
        </p>
      )}

      <form className="login__form" onSubmit={submit}>
        <label className="field">
          <span className="field__label">이메일</span>
          <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </label>
        <label className="field">
          <span className="field__label">비밀번호</span>
          <input
            className="input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </label>

        {error && (
          <p className="field__error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="btn btn--primary btn--block" disabled={pending}>
          {pending ? '잠시만요…' : '로그인'}
        </button>
      </form>

      {/* 간편 로그인은 아이디 · 비밀번호 아래, 로고만 */}
      <SocialLoginButtons onError={setSocialError} />
      {socialError && (
        <p className="field__error login__social-error" role="alert">
          {socialError}
        </p>
      )}

      <Link to="/my/signup" className="login__switch">
        처음이신가요? 회원가입
      </Link>
    </section>
  );
}
