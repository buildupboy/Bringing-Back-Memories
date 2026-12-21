import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { deleteMemoryPublication, disableMemoryPublication, fetchPublishedBooks, publishMemory } from '../../api/memoryPublication.api.js';
import { nfcUrlMatches } from './nfc.js';

function readBackNfcUrl(expectedUrl, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const reader = new window.NDEFReader();
    const controller = new AbortController();
    let settled = false;
    let timer;
    const finish = (callback, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      controller.abort();
      callback(value);
    };
    timer = setTimeout(() => {
      const error = new Error('NFC 태그를 다시 읽지 못했어요.');
      error.name = 'TimeoutError';
      finish(reject, error);
    }, timeoutMs);

    reader.addEventListener('reading', (event) => {
      if (nfcUrlMatches(event.message.records, expectedUrl)) finish(resolve, true);
    });
    reader.addEventListener('readingerror', () => {
      const error = new Error('NFC 태그 내용을 읽을 수 없어요.');
      error.name = 'ReadError';
      finish(reject, error);
    }, { once: true });
    reader.scan({ signal: controller.signal }).catch((error) => finish(reject, error));
  });
}

export default function PublishButton({ kind, snapshot }) {
  const [token, setToken] = useState('');
  const [message, setMessage] = useState('');
  const [showBooks, setShowBooks] = useState(false);
  const [tagMessage, setTagMessage] = useState('');
  const [writingTag, setWritingTag] = useState(false);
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
  async function writeNfcTag() {
    setTagMessage('');
    const url = new URL(path, window.location.origin);
    if (url.protocol !== 'https:' && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1' && url.hostname !== '[::1]') {
      setTagMessage('NFC 기록은 HTTPS 주소에서만 사용할 수 있어요.');
      return;
    }
    if (['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
      setTagMessage('현재는 로컬 주소라 다른 휴대폰에서 열 수 없어요. 서비스를 배포한 뒤 공유 주소를 기록해 주세요.');
      return;
    }
    if (!('NDEFReader' in window)) {
      setTagMessage('이 브라우저에서는 NFC 기록을 지원하지 않아요. 주소를 복사해 NFC 기록 앱에서 사용해 주세요.');
      return;
    }
    if (!window.confirm('NFC 태그에 새 주소를 기록할까요? 태그에 있던 기존 주소가 바뀔 수 있어요.')) return;
    setWritingTag(true);
    try {
      const writer = new window.NDEFReader();
      await writer.write({ records: [{ recordType: 'url', data: url.href }] });
      setTagMessage('주소를 기록했어요. 태그를 떼었다가 다시 대면 기록값을 확인할게요.');
      try {
        const matches = await readBackNfcUrl(url.href);
        setTagMessage(matches
          ? 'NFC 태그에서 같은 주소를 확인했어요.'
          : '태그는 읽었지만 기록한 주소와 달라요. 태그를 다시 기록해 주세요.');
      } catch (error) {
        setTagMessage(error?.name === 'TimeoutError'
          ? '주소 기록은 완료됐지만 태그를 다시 읽지 못했어요. 태그를 다시 대고 주소가 열리는지 확인해 주세요.'
          : '주소 기록은 완료됐지만 읽기 확인에 실패했어요. 태그를 다시 대거나 휴대폰 NFC 설정을 확인해 주세요.');
      }
    } catch (error) {
      setTagMessage(error?.name === 'NotAllowedError'
        ? 'NFC 사용 권한이 없거나 태그 기록이 취소됐어요.'
        : error?.name === 'NotSupportedError'
          ? '이 기기에서 NFC 기록을 지원하지 않아요.'
          : '태그를 찾지 못했거나 기록하지 못했어요. 다시 시도해 주세요.');
    } finally {
      setWritingTag(false);
    }
  }
  async function copyUrl() {
    const url = new URL(path, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setTagMessage('공유 주소를 복사했어요. NFC 기록 앱에 붙여 넣어 주세요.');
    } catch {
      setTagMessage('주소를 선택해 복사한 뒤 NFC 기록 앱에 붙여 넣어 주세요.');
    }
  }
  const path = `/${isMemory ? 'memory' : 'digital-book'}/${token}`;
  return <section className="memory__card"><p>{isMemory ? '주소를 아는 사람은 누구나 재생할 수 있어요. 다시 발행하면 같은 주소의 콘텐츠가 바뀌어요.' : '발행한 내용은 수정되지 않으며 발행한 계정에서만 열 수 있어요.'}</p><button type="button" className="memory__secondary" onClick={submit} disabled={publish.isPending || disable.isPending || remove.isPending}>{publish.isPending ? '발행 중…' : isMemory ? '공유 재생 페이지 발행' : '디지털 서간집 발행'}</button>{isMemory && <button type="button" className="memory__secondary" disabled={disable.isPending || publish.isPending || remove.isPending} onClick={stopSharing}>공유 중지</button>}{isMemory && <button type="button" className="memory__secondary" disabled={remove.isPending || disable.isPending || publish.isPending} onClick={deleteSharing}>공유 페이지 삭제</button>}{!isMemory && <><button type="button" className="memory__secondary" onClick={() => { if (!showBooks) books.mutate(); setShowBooks(value => !value); }}>발행한 서간집 보기</button>{showBooks && (books.isPending ? <p>불러오는 중…</p> : books.isError ? <p role="alert">발행 목록을 불러오지 못했어요. 로그인 상태를 확인해 주세요.</p> : books.data?.length ? <ul>{books.data.map(item => <li key={item.token}><Link to={`/digital-book/${item.token}`}>{new Date(item.created_at).toLocaleString('ko-KR')} 발행본</Link></li>)}</ul> : <p>발행한 서간집이 없어요.</p>)}</>}{message && <p role="status">{message}</p>}{tagMessage && <p role="status">{tagMessage}</p>}{token && <><Link className="memory__secondary" to={path}>발행 페이지 열기</Link><label className="memory__field">{isMemory ? '공유 주소' : '감상 주소'}<input readOnly value={new URL(path, window.location.origin).href} onFocus={event => event.target.select()} /></label>{isMemory && <><button type="button" className="memory__primary" disabled={writingTag} onClick={writeNfcTag}>{writingTag ? '태그 기록 중… 가까이 대 주세요' : 'NFC 태그에 주소 기록'}</button><button type="button" className="memory__secondary" onClick={copyUrl}>주소 복사</button><p className="memory__muted">NFC 기록은 지원 브라우저와 NFC가 켜진 기기에서 HTTPS로 접속해야 해요. 기록 후 태그를 다시 읽어 확인해 주세요.</p></>}{['localhost','127.0.0.1','::1'].includes(window.location.hostname) && <p>현재 주소는 이 기기에서만 열 수 있어요. 다른 기기와 공유하려면 서비스 배포가 필요해요.</p>}</>}</section>;
}
