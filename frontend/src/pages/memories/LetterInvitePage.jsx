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
  const [contentType, setContentType] = useState('photo');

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
    const allowed = invite?.collectionType === 'keyring' ? (contentType === 'photo' || contentType === 'letter' ? selected.type.startsWith('image/') : contentType === 'video' ? selected.type.startsWith('video/') : selected.type.startsWith('audio/')) : selected.type.startsWith('image/');
    if (!allowed) { setError('선택한 기록 형식에 맞는 파일을 골라 주세요.'); return; }
    const maxSize = contentType === 'video' ? 50 : 20;
    if (selected.size > maxSize * 1024 * 1024) { setError(`파일은 ${maxSize}MB 이하로 올려 주세요.`); return; }
    try { setFile({ blob: selected, preview: await readFile(selected) }); setError(''); }
    catch { setError('사진을 열지 못했어요. 다시 골라 주세요.'); }
  };
  const submit = async event => {
    event.preventDefault(); setBusy(true); setError('');
    try {
      if (file) await submitLetterImage(token, file.blob, { ...form, contentType: invite.collectionType === 'keyring' ? contentType : 'letter' });
      else await submitLetterText(token, form);
      setSent(true);
    } catch (e) { setError(e.message || '편지를 보내지 못했어요. 잠시 뒤 다시 시도해 주세요.'); }
    finally { setBusy(false); }
  };

  return <main className="memory memory--letter"><div className="memory__body letter-invite">
    <p className="memory__eyebrow">RE · FAMILY LETTERS</p>
    {loading ? <p role="status">초대 내용을 확인하고 있어요…</p> : error && !invite ? <><h1>링크를 열 수 없어요</h1><p role="alert" className="memory__error">{error}</p></> : sent ? <><h1>{invite?.collectionType === 'keyring' ? '기록을 보냈어요' : '편지를 보냈어요'}</h1><p>보내 주셔서 고마워요. 가족이 확인한 뒤 {invite?.collectionType === 'keyring' ? 'NFC 키링에 연결할 수 있어요.' : '서간집에 담을게요.'}</p></> : invite ? <>
      <h1>{invite.collectionType === 'keyring' ? <>가족의 추억을<br />함께 모아요</> : <>가족의 편지를<br />함께 모아요</>}</h1>
      <p>{invite.collectionType === 'keyring' ? `「${invite.bookTitle}」에 담을 사진, 동영상, 음성, 손편지를 보내 주세요. 받은 기록 중 하나를 NFC 키링에 연결할 수 있어요.` : `「${invite.bookTitle}」에 담을 편지 사진이나 글을 보내 주세요. 받은 가족이 확인한 뒤 책에 담습니다.`}</p>
      <form onSubmit={submit} className="letter-invite__form">
        <label className="memory__field">보내는 사람 이름 *<input name="senderName" required maxLength={60} value={form.senderName} onChange={update} /></label>
        {invite.collectionType === 'keyring' && <div className="keyring-gather__invite-types"><p>보낼 기록</p>{['photo','video','audio','letter'].map(kind => <button type="button" key={kind} aria-pressed={contentType === kind} onClick={() => { setContentType(kind); setFile(null); }}>{({photo:'사진',video:'동영상',audio:'음성',letter:'손편지'})[kind]}</button>)}</div>}
        <label className="memory__field">편지 제목 *<input name="title" required maxLength={120} value={form.title} onChange={update} placeholder="예: 할머니가 보내 주신 편지" /></label>
        <label className="memory__field">편지 쓴 사람<input name="author" maxLength={60} value={form.author} onChange={update} /></label>
        <label className="memory__field">편지 날짜<input name="date" type="date" value={form.date} onChange={update} /></label>
        <label className="letter-invite__upload memory__secondary">{invite.collectionType === 'keyring' ? contentType === 'letter' ? '손편지 사진·스캔 추가 (선택)' : '파일 선택' : '편지 사진 추가 (선택)'}<input type="file" accept={invite.collectionType === 'keyring' ? ({photo:'image/*',video:'video/*',audio:'audio/*',letter:'image/*'})[contentType] : 'image/*'} capture={contentType === 'photo' || contentType === 'letter' ? 'environment' : undefined} onChange={chooseFile} /></label>
        {file && <div className="letter-invite__preview">{contentType === 'video' ? <video src={file.preview.data} controls playsInline /> : contentType === 'audio' ? <audio src={file.preview.data} controls /> : <img src={file.preview.data} alt="보낼 기록 미리보기" />}<button type="button" className="memory__secondary" onClick={() => setFile(null)}>파일 빼기</button></div>}
        <label className="memory__field">{invite.collectionType === 'keyring' ? '함께 남길 말' : '편지 내용 또는 전하고 싶은 이야기'}{!file && ' *'}<textarea name="body" maxLength={12000} rows={7} required={!file} value={form.body} onChange={update} placeholder={invite.collectionType === 'keyring' ? '사진이나 녹음에 덧붙일 말을 적어 주세요.' : '편지 내용을 적거나 사진만 보내도 괜찮아요.'} /></label>
        {error && <p role="alert" className="memory__error">{error}</p>}
        <button className="memory__primary" type="submit" disabled={busy}>{busy ? '보내는 중…' : invite.collectionType === 'keyring' ? '기록 보내기' : '편지 보내기'}</button>
      </form>
      <p className="letter-invite__privacy">{invite.collectionType === 'keyring' ? '보낸 기록은 초대 링크를 만든 가족의 키링 받은 기록함에 전달됩니다.' : '보낸 편지는 초대 링크를 만든 가족의 서간집 받은 편지함에 전달됩니다.'}</p>
    </> : null}
  </div></main>;
}
