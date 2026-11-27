// 내 정보 — MY 프로필 카드를 누르면 오는 곳. 이름 · 휴대폰 · 소식 받기 · 로그아웃
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import PageHeader from '../../components/common/PageHeader.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import Toast, { useToast } from '../../components/common/Toast.jsx';
import Toggle from '../../components/common/Toggle.jsx';
import '../../components/common/ui.css';
import { supabase } from '../../lib/supabase.js';
import { formatPhoneInput, isPhoneLike } from './AuthParts.jsx';
import { useMe, useUpdateMe } from './useMy.js';
import './LoginPage.css';

function ProfileForm({ me }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const update = useUpdateMe();
  const toast = useToast();
  const [name, setName] = useState(me.name ?? '');
  const [phone, setPhone] = useState(me.phone ?? '');

  const dirty = name.trim() !== (me.name ?? '') || phone !== (me.phone ?? '');
  const canSave = dirty && name.trim() && isPhoneLike(phone) && !update.isPending;

  const save = (e) => {
    e.preventDefault();
    if (!canSave) return;
    update.mutate({ name: name.trim(), phone }, { onSuccess: () => toast.show('저장했어요') });
  };

  const toggleMarketing = (next) =>
    update.mutate(
      { marketingAgreed: next },
      { onSuccess: () => toast.show(next ? '기념일 · 이벤트 소식을 받아요' : '소식 받기를 껐어요') },
    );

  const logout = async () => {
    await supabase?.auth.signOut();
    queryClient.clear();
    navigate('/my/login', { replace: true });
  };

  return (
    <>
      <form className="card login__form" onSubmit={save} noValidate>
        <label className="field">
          <span className="field__label">이름</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={20} />
        </label>
        <label className="field">
          <span className="field__label">휴대폰 번호</span>
          <input
            className="input"
            type="tel"
            inputMode="numeric"
            value={phone}
            onChange={(e) => setPhone(formatPhoneInput(e.target.value))}
            autoComplete="tel"
          />
        </label>
        {update.error && (
          <p className="field__error" role="alert">
            {update.error.message}
          </p>
        )}
        <button type="submit" className="btn btn--primary btn--block" disabled={!canSave}>
          {update.isPending ? '저장하는 중…' : '저장'}
        </button>
      </form>

      <dl className="list-group profile-info">
        <div className="list-group__item">
          <dt className="list-group__label">이메일</dt>
          <dd className="list-group__hint">{me.email ?? '—'}</dd>
        </div>
        <div className="list-group__item">
          <dt className="list-group__label">로그인 방법</dt>
          <dd className="list-group__hint">{me.providerLabel}</dd>
        </div>
      </dl>

      <div className="list-group">
        <div className="list-group__item">
          <span className="list-group__label">기념일 · 이벤트 소식 받기</span>
          <Toggle
            checked={me.marketingAgreed}
            onChange={toggleMarketing}
            label="기념일 · 이벤트 소식 받기"
            disabled={update.isPending}
          />
        </div>
        <button type="button" className="list-group__item" onClick={logout}>
          <span className="list-group__label">로그아웃</span>
        </button>
      </div>

      <Toast state={toast} />
    </>
  );
}

export default function ProfilePage() {
  const query = useMe();
  return (
    <section className="page">
      <PageHeader title="내 정보" backTo="/my" />
      <QueryState query={query}>
        {(me) => {
          if (me.isDemo) {
            return (
              <div className="notice" role="status">
                <p>
                  <b>시연 계정이에요.</b> 로그인하면 내 정보를 볼 수 있어요.
                </p>
                <Link to="/my/login" className="btn btn--plain btn--sm">
                  로그인
                </Link>
              </div>
            );
          }
          if (!me.profileCompleted) return <Navigate to="/my/signup/complete" replace />;
          return <ProfileForm me={me} />;
        }}
      </QueryState>
    </section>
  );
}
