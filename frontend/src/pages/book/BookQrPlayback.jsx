// 통합 책(/make/book) 페이지에 인쇄된 사진·영상 QR 을 찍었을 때 열리는 화면. 로그인 없이 열린다.
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { fetchPublication, publicationKeys } from '../../api/memoryPublication.api.js';
import '../memories/Memories.css';

export default function BookQrPlayback() {
  const { token } = useParams();
  const valid = /^[A-Za-z0-9_-]{43}$/.test(token || '');
  const { data, isPending, isError } = useQuery({ queryKey: publicationKeys.read('qr', token), queryFn: () => fetchPublication('qr', token), enabled: valid, retry: false, staleTime: 0 });
  const media = data?.file?.data;
  return <main className="memory"><div className="memory__body">
    <p className="memory__eyebrow">RE · 책 속 QR</p>
    {valid && isPending ? <p role="status">불러오는 중…</p>
      : !valid || isError || !media ? <><h1>QR 콘텐츠를 불러올 수 없어요</h1><p>주소가 잘못되었거나 더 이상 볼 수 없는 콘텐츠예요.</p></>
      : <section className="memory__card"><h1>{data.title || (data.type === '사진' ? '사진' : '영상')}</h1>{data.type === '사진' ? <img className="memory__image" src={media} alt={data.title || '책 속 사진'} /> : <video className="memory__media" src={media} controls playsInline style={{ width: '100%' }} />}</section>}
  </div></main>;
}
