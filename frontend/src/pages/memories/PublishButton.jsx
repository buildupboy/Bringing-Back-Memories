import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { deleteMemoryPublication, disableMemoryPublication, fetchPublishedBooks, publishMemory } from '../../api/memoryPublication.api.js';

export default function PublishButton({ kind, snapshot }) {
  const [token, setToken] = useState('');
  const [message, setMessage] = useState('');
  const [showBooks, setShowBooks] = useState(false);
  const books = useMutation({ mutationFn: fetchPublishedBooks });
  const publish = useMutation({ mutationFn: () => publishMemory(kind, snapshot, setMessage) });
  const disable = useMutation({ mutationFn: disableMemoryPublication });
  const remove = useMutation({ mutationFn: deleteMemoryPublication });
  const isMemory = kind === 'memory';
  async function submit() {
    if (!window.confirm(isMemory ? '링크를 아는 사람은 누구나 이 콘텐츠를 재생할 수 있어요. 공유할까요?' : '현재 내용을 발행본으로 고정할까요? 이 계정으로만 열 수 있어요.')) return;
    setMessage('');
    try { const result = await publish.mutateAsync(); setToken(result.token); if (!isMemory && showBooks) books.mutate(); setMessage(isMemory ? '공유 페이지를 만들었어요.' : '디지털 서간집을 발행했어요.'); }
    catch (error) { setMessage(error.message || '발행하지 못했어요.'); }
  }
  async function stopSharing() {
    if (!window.confirm('공유를 중지할까요? 기존 주소로 더 이상 재생할 수 없어요.')) return;
    try { await disable.mutateAsync(); setToken(''); setMessage('공유를 중지했어요.'); }
    catch (error) { setMessage(error.message || '공유를 중지하지 못했어요.'); }
  }
  async function deleteSharing() {
    if (!window.confirm('공유 페이지와 주소를 삭제할까요? 이 주소를 기록한 NFC 태그도 더 이상 열리지 않아요. 초안의 원본 파일은 유지돼요.')) return;
    try { await remove.mutateAsync(); setToken(''); setMessage('공유 페이지를 삭제했어요.'); }
    catch (error) { setMessage(error.message || '공유 페이지를 삭제하지 못했어요.'); }
  }
  const path = `/${isMemory ? 'memory' : 'digital-book'}/${token}`;
  return <section className="memory__card"><p>{isMemory ? '주소를 아는 사람은 누구나 재생할 수 있어요. 다시 발행하면 같은 주소의 콘텐츠가 바뀌어요.' : '발행한 내용은 수정되지 않으며 발행한 계정에서만 열 수 있어요.'}</p><button type="button" className="memory__secondary" onClick={submit} disabled={publish.isPending || disable.isPending || remove.isPending}>{publish.isPending ? '발행 중…' : isMemory ? '공유 재생 페이지 발행' : '디지털 서간집 발행'}</button>{isMemory && <button type="button" className="memory__secondary" disabled={disable.isPending || publish.isPending || remove.isPending} onClick={stopSharing}>{'공유 중지'}</button>}{isMemory && <button type="button" className="memory__secondary" disabled={remove.isPending || disable.isPending || publish.isPending} onClick={deleteSharing}>공유 페이지 삭제</button>}{!isMemory && <><button type="button" className="memory__secondary" onClick={() => { if (!showBooks) books.mutate(); setShowBooks(value => !value); }}>발행한 서간집 보기</button>{showBooks && (books.isPending ? <p>불러오는 중…</p> : books.isError ? <p role="alert">발행 목록을 불러오지 못했어요. 로그인 상태를 확인해 주세요.</p> : books.data?.length ? <ul>{books.data.map(item => <li key={item.token}><Link to={`/digital-book/${item.token}`}>{new Date(item.created_at).toLocaleString('ko-KR')} 발행본</Link></li>)}</ul> : <p>발행한 서간집이 없어요.</p>)}</>}{message && <p role="status">{message}</p>}{token && <><Link className="memory__secondary" to={path}>발행 페이지 열기</Link><label className="memory__field">{isMemory ? '공유 주소' : '감상 주소'}<input readOnly value={new URL(path, window.location.origin).href} onFocus={event => event.target.select()} /></label>{['localhost','127.0.0.1','::1'].includes(window.location.hostname) && <p>현재 주소는 이 기기에서만 열 수 있어요. 다른 기기와 공유하려면 서비스 배포가 필요해요.</p>}</>}</section>;
}
