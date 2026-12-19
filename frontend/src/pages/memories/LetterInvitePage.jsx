import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { fetchLetterInvite, submitLetterImage, submitLetterText } from '../../api/letterGather.api.js';
import { readFile } from './draft.js';
import './Memories.css';
import './LetterCollection.css';

export default function LetterInvitePage() {
  const { token } = useParams();
  const [invite, setInvite] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState({ senderName: '', title: '', author: '', date: '', body: '' });
  const [file, setFile] = useState(null);

  useEffect(() => {
    let active = true;
    fetchLetterInvite(token).then(value => { if (active) setInvite(value); })
      .catch(e => { if (active) setError(e.message || '이 초대 링크는 더 이상 사용할 수 없어요.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token]);

  const update = event => setForm(current => ({ ...current, [event.target.name]: event.target.value }));
  const chooseFile = async event => {
    const selected = event.target.files?.[0] || null;
    event.target.value = '';
    if (!selected) return;
    if (!selected.type.startsWith('image/')) { setError('편지 사진 파일을 골라 주세요.'); return; }
    if (selected.size > 20 * 1024 * 1024) { setError('사진은 20MB 이하로 올려 주세요.'); return; }
    try { setFile({ blob: selected, preview: await readFile(selected) }); setError(''); }
    catch { setError('사진을 열지 못했어요. 다시 골라 주세요.'); }
  };
  const submit = async event => {
    event.preventDefault(); setBusy(true); setError('');
    try {
      if (file) await submitLetterImage(token, file.blob, form);
      else await submitLetterText(token, form);
      setSent(true);
    } catch (e) { setError(e.message || '편지를 보내지 못했어요. 잠시 뒤 다시 시도해 주세요.'); }
    finally { setBusy(false); }
  };

  return <main className="memory memory--letter"><div className="memory__body letter-invite">
    <p className="memory__eyebrow">RE · FAMILY LETTERS</p>
    {loading ? <p role="status">초대 내용을 확인하고 있어요…</p> : error && !invite ? <><h1>링크를 열 수 없어요</h1><p role="alert" className="memory__error">{error}</p></> : sent ? <><h1>편지를 보냈어요</h1><p>보내 주셔서 고마워요. 가족이 확인한 뒤 서간집에 담을게요.</p></> : invite ? <>
      <h1>가족의 편지를<br />함께 모아요</h1>
      <p>「{invite.bookTitle}」에 담을 편지 사진이나 글을 보내 주세요. 받은 가족이 확인한 뒤 책에 담습니다.</p>
      <form onSubmit={submit} className="letter-invite__form">
        <label className="memory__field">보내는 사람 이름 *<input name="senderName" required maxLength={60} value={form.senderName} onChange={update} /></label>
        <label className="memory__field">편지 제목 *<input name="title" required maxLength={120} value={form.title} onChange={update} placeholder="예: 할머니가 보내 주신 편지" /></label>
        <label className="memory__field">편지 쓴 사람<input name="author" maxLength={60} value={form.author} onChange={update} /></label>
        <label className="memory__field">편지 날짜<input name="date" type="date" value={form.date} onChange={update} /></label>
        <label className="letter-invite__upload memory__secondary">편지 사진 추가 (선택)<input type="file" accept="image/*" capture="environment" onChange={chooseFile} /></label>
        {file && <div className="letter-invite__preview"><img src={file.preview.data} alt="보낼 편지 사진 미리보기" /><button type="button" className="memory__secondary" onClick={() => setFile(null)}>사진 빼기</button></div>}
        <label className="memory__field">편지 내용 또는 전하고 싶은 이야기{!file && ' *'}<textarea name="body" maxLength={12000} rows={7} required={!file} value={form.body} onChange={update} placeholder="편지 내용을 적거나 사진만 보내도 괜찮아요." /></label>
        {error && <p role="alert" className="memory__error">{error}</p>}
        <button className="memory__primary" type="submit" disabled={busy}>{busy ? '보내는 중…' : '편지 보내기'}</button>
      </form>
      <p className="letter-invite__privacy">보낸 편지는 초대 링크를 만든 가족의 서간집 받은 편지함에 전달됩니다.</p>
    </> : null}
  </div></main>;
}
