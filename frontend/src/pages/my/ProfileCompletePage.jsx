// Y-08 기본 정보 입력 — 카카오 · 구글로 처음 들어왔거나, 기본 정보 없이 만들어진 계정
//   이름 · 휴대폰 · 약관 동의를 받기 전에는 MY 가 이 화면으로 보낸다.
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import PageHeader from '../../components/common/PageHeader.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import '../../components/common/ui.css';
import { supabase } from '../../lib/supabase.js';
import { EMPTY_AGREEMENTS, formatPhoneInput, isPhoneLike, requiredAgreed, TermsAgreement } from './AuthParts.jsx';
import { useCompleteProfile, useMe } from './useMy.js';
import './LoginPage.css';

function CompleteForm({ me }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const complete = useCompleteProfile();
  const [name, setName] = useState(me.suggestedName ?? '');
  const [phone, setPhone] = useState('');
  const [agree, setAgree] = useState(EMPTY_AGREEMENTS);

  const canSubmit = name.trim() && isPhoneLike(phone) && requiredAgreed(agree) && !complete.isPending;

  const submit = (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    complete.mutate(
      { name: name.trim(), phone, agreements: agree },
      { onSuccess: () => navigate('/my', { replace: true }) },
    );
  };

  const switchAccount = async () => {
    await supabase?.auth.signOut();
    queryClient.clear();
    navigate('/my/login', { replace: true });
  };

  return (
    <>
      <p className="login__lead">
        처음 오셨네요.
        <br />
        기본 정보만 알려주세요.
      </p>
      <p className="muted text-sm">
        {me.providerLabel}로 로그인했어요{me.email ? ` · ${me.email}` : ''}
      </p>

      <form className="login__form" onSubmit={submit} noValidate>
        <label className="field">
          <span className="field__label">이름</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={20} required />
        </label>
        <label className="field">
          <span className="field__label">휴대폰 번호</span>
          <input
            className="input"
            type="tel"
            inputMode="numeric"
            placeholder="010-1234-5678"
            value={phone}
            onChange={(e) => setPhone(formatPhoneInput(e.target.value))}
            autoComplete="tel"
            required
          />
          <span className="field__hint">시안 도착 · 배송 소식을 알려드려요</span>
        </label>

        <TermsAgreement agree={agree} onChange={setAgree} />

        {complete.error && (
          <p className="field__error" role="alert">
            {complete.error.message}
          </p>
        )}

        <button type="submit" className="btn btn--primary btn--block" disabled={!canSubmit}>
          {complete.isPending ? '저장하는 중…' : '시작하기'}
        </button>
      </form>

      <button type="button" className="login__switch login__switch--sub" onClick={switchAccount}>
        다른 계정으로 로그인
      </button>
    </>
  );
}

export default function ProfileCompletePage() {
  const query = useMe();
  return (
    <section className="page">
      <PageHeader title="기본 정보" backTo="/my" />
      <QueryState query={query}>
        {(me) => (me.profileCompleted ? <Navigate to="/my" replace /> : <CompleteForm me={me} />)}
      </QueryState>
    </section>
  );
}
