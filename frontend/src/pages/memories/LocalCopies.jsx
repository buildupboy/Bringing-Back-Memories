import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { deleteRecord, listRecords } from './localStore.js';

export default function LocalCopies({ kind, onClose, onDeleted, ownerId }) {
  const isBook = kind === 'book';
  const prefix = isBook ? 're-local-book-' : 're-local-memory-';
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState('');
  const load = async () => { try { const records = await listRecords(prefix); setItems(ownerId ? records.filter(item => item.value.ownerId === ownerId) : records); setStatus('ready'); } catch { setStatus('error'); setMessage('이 기기의 사본 목록을 불러오지 못했어요.'); } };
  useEffect(() => { load(); }, [prefix]);
  const remove = async key => { if (!window.confirm('이 기기에서 이 사본을 삭제할까요?')) return; try { await deleteRecord(key); const id = key.slice(prefix.length); try { if (localStorage.getItem(prefix + 'latest') === id) localStorage.removeItem(prefix + 'latest'); } catch { /* 저장소 접근 실패 */ } onDeleted?.(id); await load(); } catch { setMessage('사본을 삭제하지 못했어요.'); } };
  return <section className="memory__card"><h3>이 기기의 {isBook ? '서간집' : '추억'} 사본</h3><p>이 사본은 이 브라우저에만 보관되며, 브라우저 데이터를 지우면 함께 삭제돼요.</p>{status === 'loading' && <p role="status">불러오는 중…</p>}{message && <p className="memory__error" role="alert">{message}</p>}{status === 'ready' && !items.length && <p>아직 저장된 사본이 없어요.</p>}{items.map(({key,value}) => <div key={key} className="memory__copy-row"><div><strong>{isBook ? value.book?.title || '서간집' : value.draft?.title || '추억'}</strong><p>{value.createdAt ? new Date(value.createdAt).toLocaleString('ko-KR') : '저장 날짜 없음'}</p></div><Link to={`${isBook ? '/digital-book/' : '/memory/'}${encodeURIComponent(key.slice(prefix.length))}`}>열기</Link><button type="button" onClick={() => remove(key)}>삭제</button></div>)}<button type="button" className="memory__secondary" onClick={onClose}>닫기</button></section>;
}

