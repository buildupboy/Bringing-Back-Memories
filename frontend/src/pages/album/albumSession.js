import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase.js';

// 사진첩 화면에서 로그인 상태를 알아내는 훅. Supabase 설정이 없으면 항상 로그아웃 상태다.
export function useAlbumSession() {
  const [state, setState] = useState({ session: null, ready: !supabase });
  useEffect(() => {
    if (!supabase) return undefined;
    let active = true;
    supabase.auth.getSession().then(({ data }) => { if (active) setState({ session: data.session, ready: true }); });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => { if (active) setState({ session, ready: true }); });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, []);
  return state;
}
