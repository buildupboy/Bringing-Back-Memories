import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useNavigate } from './albumNavigate.js';
import { AlbumButton, AlbumPage } from './AlbumUI.jsx';
import { useAlbumSession } from './albumSession.js';
import { supabase } from '../../lib/supabase.js';
import { SubtleButton } from './AlbumStage2UI.jsx';

// 사진첩용 로그인·가입 화면. (앱 공통 로그인 화면이 생기기 전까지 사진첩에서 쓰는 임시 화면)
// 로그인하면 사진이 서버에 저장되고, 가족 초대·가족 사진 가져오기를 쓸 수 있다.
const ERRORS = {
  'Invalid login credentials': '이메일 또는 비밀번호가 맞지 않아요.',
  'User already registered': '이미 가입된 이메일이에요. 로그인해 주세요.',
  'Email not confirmed': '이메일 인증을 먼저 완료해 주세요.',
};

export default function AlbumLoginPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next')?.startsWith('/album') ? params.get('next') : '/album/method';
  const { session, ready } = useAlbumSession();
  const [mode, setMode] = useState('login'); // login | signup
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (!supabase) { setError('로그인 설정이 아직 연결되지 않았어요.'); return; }
    if (!email.trim() || password.length < 6) { setError('이메일과 6자 이상의 비밀번호를 입력해 주세요.'); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      if (mode === 'login') {
        const { error: reason } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (reason) throw reason;
        navigate(next, { replace: true });
      } else {
        const { data, error: reason } = await supabase.auth.signUp({ email: email.trim(), password });
        if (reason) throw reason;
        if (data.session) navigate(next, { replace: true });
        else { setNotice('가입 확인 메일을 보냈어요. 메일의 링크를 누른 뒤 로그인해 주세요.'); setMode('login'); }
      }
    } catch (reason) {
      setError(ERRORS[reason.message] || reason.message || '처리하지 못했어요. 잠시 후 다시 시도해 주세요.');
    } finally { setBusy(false); }
  }

  async function logout() {
    await supabase?.auth.signOut();
    setNotice('로그아웃했어요.');
  }

  if (!ready) return <AlbumPage title="로그인" />;

  return (
    <AlbumPage title={session ? '로그인되어 있어요' : mode === 'login' ? '로그인' : '회원가입'} intro={session ? `${session.user.email} 계정으로 사진을 저장하고 있어요.` : '로그인하면 사진이 안전하게 저장되고, 가족과 함께 사진을 모을 수 있어요.'} onBack={() => navigate(next, { replace: true })}
      footer={session ? <AlbumButton onClick={() => navigate(next, { replace: true })}>계속하기</AlbumButton> : <AlbumButton type="submit" form="album-login-form" disabled={busy}>{busy ? '확인하는 중…' : mode === 'login' ? '로그인' : '가입하기'}</AlbumButton>}>
      {session ? (
        <>
          <SubtleButton onClick={logout}>로그아웃</SubtleButton>
          {notice && <p className="album-flow__notice" role="status">{notice}</p>}
        </>
      ) : (
        <form id="album-login-form" className="album-stage__section" onSubmit={submit} noValidate>
          <label className="album-stage__field">이메일<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="example@email.com" /></label>
          <label className="album-stage__field">비밀번호<input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="6자 이상" /></label>
          {error && <p className="album-stage__error" role="alert">{error}</p>}
          {notice && <p className="album-flow__notice" role="status">{notice}</p>}
          <SubtleButton onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); }}>{mode === 'login' ? '처음이세요? 회원가입' : '이미 계정이 있어요. 로그인'}</SubtleButton>
        </form>
      )}
    </AlbumPage>
  );
}
