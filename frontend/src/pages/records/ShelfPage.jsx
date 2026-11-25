import { useMutation } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { fetchPublishedBooks } from '../../api/memoryPublication.api.js';

export default function ShelfPage() {
  const books = useMutation({ mutationFn: fetchPublishedBooks });
  return <section>
    <h2>발행한 서간집</h2>
    <p className="page__desc">발행할 때 사용한 계정으로 로그인하면 볼 수 있어요.</p>
    <button type="button" disabled={books.isPending} onClick={() => books.mutate()}>발행한 서간집 불러오기</button>
    {books.isPending ? <p role="status">서간집을 불러오는 중이에요…</p> : books.isError ? <><p role="alert">발행한 서간집을 불러오지 못했어요. 로그인과 서버 연결을 확인해 주세요.</p><Link to="/my/login">로그인하기</Link></> : books.isSuccess && (books.data?.length ? <ul>{books.data.map(item => <li key={item.token}><Link to={`/digital-book/${item.token}`}>{new Date(item.created_at).toLocaleString('ko-KR')} 발행본 열기</Link></li>)}</ul> : <p>아직 발행한 서간집이 없어요.</p>)}
  </section>;
}
