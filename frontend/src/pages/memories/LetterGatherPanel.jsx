import { useEffect, useState } from 'react';
import { createLetterGatherInvite, deleteLetterSubmission, fetchLetterGatherInbox, revokeLetterGatherInvite } from '../../api/letterGather.api.js';

const fullUrl = path => new URL(path, window.location.origin).href;
const dateLabel = value => value ? new Date(value).toLocaleDateString('ko-KR') : '';

async function copyText(value) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }
  const field = document.createElement('textarea');
  field.value = value;
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.appendChild(field);
  field.select();
  const copied = document.execCommand('copy');
  field.remove();
  if (!copied) throw new Error('복사할 수 없어요.');
}

export default function LetterGatherPanel({ book, setBook, signedIn, onImported }) {
  const [inbox, setInbox] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const invite = book.letterGatherInvite;
  const inviteExpired = Boolean(invite?.expiresAt && new Date(invite.expiresAt).getTime() <= Date.now());

  const refresh = async () => {
    if (!signedIn) return;
    setLoading(true); setError('');
    try { setInbox(await fetchLetterGatherInbox(book.id)); setLoaded(true); }
    catch (e) { setError(e.message || '받은 편지를 불러오지 못했어요.'); }
    finally { setLoading(false); }
  };
  useEffect(() => {
    if (!signedIn || !open) return undefined;
    let active = true;
    setLoading(true);
    setError('');
    fetchLetterGatherInbox(book.id).then(value => { if (active) { setInbox(value); setLoaded(true); } })
      .catch(e => { if (active) setError(e.message || '받은 편지를 불러오지 못했어요.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [signedIn, book.id, open]);

  const create = async () => {
    setBusy(true); setError(''); setMessage('');
    try {
      const link = await createLetterGatherInvite(book.title, book.id);
      setBook(previous => ({ ...previous, letterGatherInvite: link }));
      setMessage('초대 링크를 만들었어요. 가족에게 보내 편지를 받아 보세요.');
    } catch (e) { setError(e.message || '초대 링크를 만들지 못했어요.'); }
    finally { setBusy(false); }
  };
  const share = async () => {
    if (!invite?.path) return;
    const url = fullUrl(invite.path);
    const text = `우리 가족 서간집에 담을 편지를 모으고 있어요. 이 링크에서 편지 사진이나 내용을 보내 주세요.`;
    try {
      if (navigator.share) await navigator.share({ title: book.title || '가족 서간집', text, url });
      else { await copyText(`${text}\n${url}`); setMessage('안내 문구와 링크를 복사했어요. 가족에게 붙여넣어 보내 주세요.'); }
    } catch (e) {
      if (e?.name !== 'AbortError') {
        try { await copyText(`${text}\n${url}`); setMessage('안내 문구와 링크를 복사했어요. 가족에게 붙여넣어 보내 주세요.'); }
        catch { setError('공유하지 못했어요. 링크를 직접 복사해 주세요.'); }
      }
    }
  };
  const copy = async () => {
    try { await copyText(fullUrl(invite.path)); setMessage('초대 링크를 복사했어요.'); }
    catch { setError('링크를 복사하지 못했어요.'); }
  };
  const revoke = async () => {
    if (!invite?.token || !window.confirm('이 링크를 회수할까요? 이미 받은 편지는 받은 편지함에 남아요.')) return;
    setBusy(true); setError('');
    try { await revokeLetterGatherInvite(invite.token); setBook(previous => ({ ...previous, letterGatherInvite: null })); setMessage('링크를 회수했어요. 이미 받은 편지는 그대로 남아 있어요.'); }
    catch (e) { setError(e.message || '링크를 회수하지 못했어요.'); }
    finally { setBusy(false); }
  };
  const pendingCount = inbox.filter(row => !book.letters.some(letter => letter.submissionId === row.id)).length;
  const importGatheredLetters = async () => {
    setBusy(true); setError(''); setMessage('');
    try {
      // Pull the latest server inbox when importing, matching the photo album's
      // explicit “bring in gathered photos” action.
      const latest = await fetchLetterGatherInbox(book.id);
      setInbox(latest); setLoaded(true);
      const existing = new Set(book.letters.map(letter => letter.submissionId).filter(Boolean));
      const chosen = latest.filter(row => !existing.has(row.id));
      if (!chosen.length) { setMessage('새로 가져올 편지가 없어요.'); return; }
      const letters = chosen.map(row => {
        const image = typeof row.image_ref === 'string' ? row.image_ref : null;
        const mime = image?.match(/^data:([^;]+);/)?.[1] || 'image/jpeg';
        return {
          id: crypto.randomUUID(), submissionId: row.id,
          type: image ? '손편지' : '디지털 편지', method: '가족에게 받음',
          title: row.title || '가족이 보낸 편지', author: row.author || row.sender_name,
          recipient: '', date: row.letter_date || '', text: row.body || '', storyBefore: '', storyAfter: '',
          files: image ? [{ name: row.title || '가족이 보낸 편지', type: mime, data: image }] : [],
          sides: [], inclusion: image ? (row.body ? '원본 + 정리본' : '원본만') : '텍스트만',
          font: '기본', relatedPhotos: [], status: '가족에게 받음',
        };
      });
      setBook(previous => {
        const known = new Set(previous.letters.map(letter => letter.submissionId).filter(Boolean));
        const fresh = letters.filter(letter => !known.has(letter.submissionId));
        return fresh.length ? { ...previous, letters: [...previous.letters, ...fresh] } : previous;
      });
      onImported?.(letters[0].id);
      setMessage(`${letters.length}통을 서간집 초안에 가져왔어요.`);
    } catch (e) { setError(e.message || '함께 모은 편지를 가져오지 못했어요.'); }
    finally { setBusy(false); }
  };
  const remove = async id => {
    if (!window.confirm('받은 편지를 받은 편지함에서 삭제할까요?')) return;
    try { await deleteLetterSubmission(id, book.id); setInbox(rows => rows.filter(row => row.id !== id)); }
    catch (e) { setError(e.message || '받은 편지를 삭제하지 못했어요.'); }
  };

  return <section className="letter-gather memory__card">
    <div className="letter-gather__heading"><div><p className="memory__eyebrow">FAMILY LETTERS</p><h3>가족과 함께 편지 모으기</h3></div><span className="letter-gather__count">{loaded ? `${inbox.length}통 도착` : '편지 모으기'}</span></div>
    <p>초대 링크를 가족에게 보내 편지 사진이나 글을 모으고, 사진첩처럼 모인 편지를 서간집 초안으로 가져올 수 있어요.</p>
    {!signedIn ? <p className="letter-gather__notice">가족 초대 링크를 만들려면 로그인해 주세요. 이 기기에서 직접 등록은 계속할 수 있어요.</p> : invite?.path && !inviteExpired ? <>
      <div className="letter-gather__link"><span>{fullUrl(invite.path)}</span><small>{dateLabel(invite.expiresAt)}까지</small></div>
      <div className="memory__row"><button type="button" className="memory__primary" onClick={share}>가족에게 링크 보내기</button><button type="button" className="memory__secondary" onClick={copy}>링크 복사</button></div>
      <button type="button" className="memory__secondary" disabled={busy} onClick={revoke}>초대 링크 회수</button>
    </> : <>
      {inviteExpired && <p className="letter-gather__notice">초대 링크가 만료됐어요. 새 링크를 만들어 다시 보내 주세요.</p>}
      <button type="button" className="memory__primary" disabled={busy || !book.title?.trim()} onClick={create}>{busy ? '링크 만드는 중…' : inviteExpired ? '새 초대 링크 만들기' : '가족 초대 링크 만들기'}</button>
    </>}
    {signedIn && <button type="button" className="memory__secondary" aria-expanded={open} onClick={() => setOpen(value => !value)}>{open ? '함께 모은 편지 현황 접기' : '함께 모은 편지 현황 보기'}</button>}
    {open && signedIn && <div className="letter-gather__inbox"><div className="letter-gather__inbox-head"><strong>받은 편지 {inbox.length}통</strong><button type="button" onClick={refresh} disabled={loading}>{loading ? '불러오는 중…' : '새로고침'}</button></div>
      {!loading && !inbox.length && <p>아직 받은 편지가 없어요. 가족에게 초대 링크를 보내 보세요.</p>}
      {inbox.length > 0 && <p className="letter-gather__notice">새 편지 {pendingCount}통 · 서간집에 담은 편지 {inbox.length - pendingCount}통</p>}
      {pendingCount > 0 && <button type="button" className="memory__primary" disabled={busy || loading} onClick={importGatheredLetters}>{busy ? '가져오는 중…' : `함께 모은 편지 ${pendingCount}통 가져오기`}</button>}
      {inbox.map(row => {
        const imported = book.letters.some(letter => letter.submissionId === row.id);
        return <article className="letter-gather__item" key={row.id}>
          <div><strong>{row.title || '가족이 보낸 편지'}</strong><small>{row.sender_name}{row.author ? ` · ${row.author}` : ''}{row.letter_date ? ` · ${row.letter_date}` : ''}</small></div>
          {row.image_ref && <img src={row.image_ref} alt={`${row.title} 사진`} />}
          {row.body && <p>{row.body}</p>}
          <div className="letter-gather__item-foot"><small>{imported ? '서간집에 담음' : `받은 날짜 ${dateLabel(row.created_at)}`}</small><button type="button" onClick={() => remove(row.id)}>삭제</button></div>
        </article>;
      })}
    </div>}
    {message && <p role="status" className="letter-gather__message">{message}</p>}{error && <p role="alert" className="memory__error">{error}</p>}
  </section>;
}
