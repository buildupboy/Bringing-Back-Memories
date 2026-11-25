import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchSelectableAlbums, shelfKeys } from '../../api/shelf.api.js';
import { supabase } from '../../lib/supabase.js';
import { selectableAlbums } from './albumSelection.js';

export default function AlbumPicker({ selected, onSelect, onCancel }) {
  const [auth, setAuth] = useState({ ready: !supabase, userId: null });
  useEffect(() => {
    if (!supabase) return undefined;
    let active = true;
    let changed = false;
    supabase.auth.getSession().then(({ data }) => { if (active && !changed) setAuth({ ready: true, userId: data.session?.user?.id || null }); }).catch(() => { if (active && !changed) setAuth({ ready: true, userId: null }); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => { changed = true; if (active) setAuth({ ready: true, userId: session?.user?.id || null }); });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: [...shelfKeys.selectableAlbums(), auth.userId], queryFn: fetchSelectableAlbums, enabled: Boolean(auth.userId), retry: false, gcTime: 0,
  });
  const albums = selectableAlbums(data);
  return <><p className="memory__eyebrow">내 보관함</p><h2>키링에 담을 앨범을 선택해요</h2><p>내가 소유한 완성된 앨범의 수록 사진만 공유해요. 발행 후 앨범을 수정하려면 다시 발행해 주세요.</p>
    {!auth.ready || (auth.userId && isPending) ? <p role="status">보관함을 불러오는 중이에요…</p> : !auth.userId ? <p role="alert">앨범을 선택하려면 로그인해 주세요.</p> : isError ? <section className="memory__card"><h3>보관함을 불러오지 못했어요</h3><p role="status">{error?.message || '다시 확인해 주세요.'}</p><button type="button" className="memory__secondary" onClick={() => refetch()}>다시 확인</button></section> : !albums.length ? <section className="memory__card"><h3>선택할 앨범이 없어요</h3><p>완성된 내 앨범이 생기면 여기에서 선택할 수 있어요.</p></section> : <div className="memory__list">{albums.map(album => <button type="button" key={album.id} className="memory__choice memory__album-choice" aria-pressed={selected?.id === album.id} onClick={() => onSelect({ id: album.id, title: album.title, description: album.description || '' })}><span className="memory__album-icon" aria-hidden="true">▧</span><span><strong>{album.title}</strong><small>{album.description || '보관함 앨범'}</small></span></button>)}</div>}
    <button type="button" className="memory__secondary" onClick={onCancel}>다른 추억 선택하기</button></>;
}
