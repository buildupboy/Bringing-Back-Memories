import { useQuery } from '@tanstack/react-query';
import { fetchSelectableAlbums, shelfKeys } from '../../api/shelf.api.js';

// 선택 값은 앨범 참조와 표시 정보만 보관한다. 실제 콘텐츠 조회·권한은 서버 연동 후 처리한다.
export default function AlbumPicker({ selected, onSelect, onCancel }) {
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey:shelfKeys.selectableAlbums(), queryFn:fetchSelectableAlbums, retry:false,
  });
  const albums = Array.isArray(data?.albums) ? data.albums.filter(album => typeof album?.id === 'string' && typeof album.title === 'string') : [];
  return <><p className="memory__eyebrow">내 보관함</p><h2>키링에 담을 앨범을 선택해요</h2><p>키링에는 앨범 파일 자체가 아니라 앨범을 볼 수 있는 페이지 주소가 연결돼요.</p>{isPending && <p role="status">보관함을 불러오는 중이에요…</p>}{isError && <section className="memory__card"><h3>보관함 연결 준비 중</h3><p role="status">{error?.message || '앨범을 불러오지 못했어요. 다시 확인해 주세요.'}</p><button type="button" className="memory__secondary" onClick={() => refetch()}>다시 확인</button></section>}{!isPending && !isError && !albums.length && <section className="memory__card"><h3>선택할 앨범이 없어요</h3><p>보관함에 앨범이 생기면 여기에서 선택할 수 있어요.</p></section>}{albums.length > 0 && <div className="memory__list">{albums.map(album => <button type="button" key={album.id} className="memory__choice memory__album-choice" aria-pressed={selected?.id === album.id} onClick={() => onSelect({id:album.id,title:album.title,description:album.description || ''})}><span className="memory__album-icon" aria-hidden="true">▧</span><span><strong>{album.title}</strong><small>{album.description || '보관함 앨범'}</small></span></button>)}</div>}<button type="button" className="memory__secondary" onClick={onCancel}>다른 추억 선택하기</button></>;
}
