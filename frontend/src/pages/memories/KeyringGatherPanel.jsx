import { useEffect, useState } from 'react';
import { createLetterGatherInvite, fetchLetterGatherInbox } from '../../api/letterGather.api.js';
import './Memories.css';

const urlFor = path => new URL(path, window.location.origin).href;
const labels = { photo: '사진', video: '동영상', audio: '음성', letter: '손편지' };

export default function KeyringGatherPanel({ bookId, title, invite, onInvite, onChoose, chosenId }) {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    setBusy(true); setError('');
    fetchLetterGatherInbox(bookId).then(rows => { if (active) setItems(rows); })
      .catch(e => { if (active) setError(e.message || '받은 기록을 불러오지 못했어요.'); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [bookId, open]);
  const create = async () => {
    setBusy(true); setError(''); setMessage('');
    try {
      const result = await createLetterGatherInvite(title || 'NFC 키링', bookId, 'keyring');
      onInvite(result); setMessage('초대 링크를 만들었어요. 가족에게 보내 사진이나 기록을 받아 보세요.');
    } catch (e) { setError(e.message || '초대 링크를 만들지 못했어요.'); }
    finally { setBusy(false); }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(urlFor(invite.path)); setMessage('초대 링크를 복사했어요.'); }
    catch { setError('링크 복사에 실패했어요. 주소를 직접 복사해 주세요.'); }
  };
  return <section className="memory__card keyring-gather">
    <p className="memory__eyebrow">FAMILY MEMORIES</p>
    <h3>가족에게 기록을 받아 NFC에 연결하기</h3>
    <p>초대 링크를 가족에게 보내 사진, 동영상, 음성, 손편지를 받아요. 받은 기록 중 하나를 골라 키링에 연결할 수 있어요.</p>
    {invite?.path ? <><div className="keyring-gather__link"><span>{urlFor(invite.path)}</span><button type="button" className="memory__secondary" onClick={copy}>링크 복사</button></div></> : <button type="button" className="memory__primary" disabled={busy || !bookId} onClick={create}>{busy ? '링크 만드는 중…' : '가족 초대 링크 만들기'}</button>}
    <button type="button" className="memory__secondary" onClick={() => setOpen(value => !value)}>{open ? '받은 기록 닫기' : '함께 모은 기록 보기'}</button>
    {open && <div className="keyring-gather__items">{busy ? <p role="status">받은 기록을 불러오는 중…</p> : items.length ? items.map(item => {
      const kind = item.content_type || 'letter';
      return <article className="keyring-gather__item" key={item.id}>
        <div className="keyring-gather__item-title"><strong>{item.title || labels[kind]}</strong><small>{labels[kind]} · {item.sender_name}</small></div>
        {kind === 'photo' && item.image_ref && <img src={item.image_ref} alt={item.title || '받은 사진'} />}
        {kind === 'video' && item.image_ref && <video src={item.image_ref} controls playsInline />}
        {kind === 'audio' && item.image_ref && <audio src={item.image_ref} controls />}
        {kind === 'letter' && item.image_ref && <img src={item.image_ref} alt={`${item.title || '손편지'} 사진`} />}
        {kind === 'letter' && item.body && <p className="keyring-gather__letter">{item.body}</p>}
        <button type="button" className={chosenId === item.id ? 'memory__primary' : 'memory__secondary'} onClick={() => onChoose(item)}>{chosenId === item.id ? 'NFC에 연결됨' : '이 기록을 NFC에 연결'}</button>
      </article>;
    }) : <p>아직 받은 기록이 없어요. 초대 링크를 가족에게 보내 보세요.</p>}</div>}
    {message && <p className="keyring-gather__message" role="status">{message}</p>}{error && <p className="memory__error" role="alert">{error}</p>}
  </section>;
}
