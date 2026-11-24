import { useEffect, useState } from 'react';
import { useNavigate } from './albumNavigate.js';
import { AlbumButton, AlbumPage } from './AlbumUI.jsx';
import { albumDraft, useAlbumDraft } from './albumDraft.js';
import { EmptyPhotos, PhotoGrid, PhotoViewer, SubtleButton } from './AlbumStage2UI.jsx';
import { createAlbumInvite, fetchAlbumContributors } from '../../api/photo.api.js';
import { ensureServerAlbum, importFamilyPhotos } from './albumSync.js';

function inviteUrl(token) {
  return `${window.location.origin}/join/${encodeURIComponent(token)}`;
}

const formatDate = (iso) => { const date = new Date(iso); return `${date.getMonth() + 1}월 ${date.getDate()}일`; };

async function copyText(value) {
  if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(value); return; }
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

export default function AlbumSharedPage({ status = false }) {
  const navigate = useNavigate();
  const { photos, inviteCode, inviteExpiresAt, serverProjectId } = useAlbumDraft();
  const [notice, setNotice] = useState('');
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [contributors, setContributors] = useState([]); // 서버에 사진을 올린 가족(참여자) 현황
  const url = inviteCode ? inviteUrl(inviteCode) : '';
  const expired = inviteExpiresAt && new Date(inviteExpiresAt) <= new Date();
  // 참여자: 내가 올린 사진('나')이 먼저, 그다음 사진에 적힌 이름 순서
  const people = [...new Set(['나', ...photos.map((photo) => photo.participant).filter(Boolean)])];
  const counts = Object.fromEntries(people.map((person) => [person, photos.filter((photo) => photo.participant === person).length]));
  const participantCount = people.filter((person) => counts[person] > 0).length;
  const familyLoaded = photos.filter((photo) => photo.serverId && photo.method === 'shared').length;
  const familyOnServer = contributors.reduce((total, item) => total + item.photoCount, 0);
  const waiting = Math.max(0, familyOnServer - familyLoaded); // 서버에는 올라왔지만 아직 가져오지 않은 가족 사진

  // 수집 현황 화면을 열면 가족이 올린 사진 수를 서버에서 확인한다. (로그인하지 않았으면 건너뜀)
  useEffect(() => {
    if (!status || !serverProjectId) return;
    fetchAlbumContributors(serverProjectId).then((result) => setContributors(result.contributors)).catch(() => {});
  }, [status, serverProjectId]);

  async function makeInvite() {
    setBusy(true);
    try {
      const projectId = await ensureServerAlbum();
      if (!projectId) { navigate('/album/login?next=/album/shared'); return; } // 초대 주소는 로그인해야 만들 수 있다.
      const result = await createAlbumInvite(projectId);
      albumDraft.setInvite(result.token, result.expiresAt);
      setNotice('초대 주소를 만들었어요. 이전 주소는 더 이상 쓸 수 없어요.');
    } catch (error) {
      setNotice(error.message || '초대 주소를 만들지 못했어요. 잠시 후 다시 시도해 주세요.');
    } finally { setBusy(false); }
  }

  async function pullFamilyPhotos() {
    setBusy(true);
    try {
      const count = await importFamilyPhotos();
      setNotice(count ? `가족 사진 ${count}장을 가져왔어요.` : '새로 가져올 가족 사진이 없어요.');
      if (serverProjectId) fetchAlbumContributors(serverProjectId).then((result) => setContributors(result.contributors)).catch(() => {});
    } catch (error) {
      setNotice(error.message || '가족 사진을 가져오지 못했어요.');
    } finally { setBusy(false); }
  }

  async function copyInvite() {
    if (!url) return;
    try { await copyText(url); setNotice('초대 주소를 복사했어요.'); }
    catch { setNotice('자동 복사에 실패했어요. 주소를 길게 눌러 직접 복사해 주세요.'); }
  }

  async function shareInvite() {
    if (!url) return;
    if (navigator.share) {
      try { await navigator.share({ title: 'RE 사진첩 함께 모으기', text: '가족과 함께 사진을 모아 보세요.', url }); setNotice('초대 주소 공유 창을 열었어요.'); }
      catch (error) { if (error.name !== 'AbortError') await copyInvite(); }
    } else await copyInvite();
  }

  if (status) {
    return (
      <AlbumPage title="사진 수집 현황" intro="모은 사진을 확인해 보세요." onBack={() => navigate('/album/shared')} footer={<AlbumButton disabled={!photos.length} onClick={() => navigate('/album/duplicates')}>중복 사진 확인하기</AlbumButton>}>
        <div className="album-stage__summary"><span>전체 수집 사진</span><strong>{photos.length}장</strong></div>
        <div className="album-stage__summary"><span>사진을 추가한 참여자</span><strong>{participantCount}명</strong></div>
        <section className="album-stage__section"><h2>참여자별 수집 현황</h2><div className="album-stage__people">{people.map((person) => <div key={person} className="album-stage__person"><span>{person}</span><strong>{counts[person]}장</strong></div>)}</div><p className="album-stage__muted">내가 올린 사진은 ‘나’, 가족이 올린 사진은 가족이 쓴 이름으로 집계돼요.</p>{waiting > 0 && <p className="album-flow__notice" role="status">가족이 올린 새 사진 {waiting}장이 있어요.</p>}<div className="album-stage__actions"><SubtleButton disabled={busy || !serverProjectId} onClick={pullFamilyPhotos}>{busy ? '가져오는 중…' : '가족 사진 가져오기'}</SubtleButton></div>{notice && <p className="album-flow__notice" role="status">{notice}</p>}</section>
        <section className="album-stage__section"><h2>모은 사진</h2>{photos.length ? <PhotoGrid photos={photos} onPreview={setPreview} /> : <EmptyPhotos />}</section>
        <section className="album-stage__section"><h2>공유 정보</h2><p className="album-stage__muted">{inviteCode ? (expired ? '초대 주소가 만료되었어요. 새로 만들어 주세요.' : '초대 주소가 준비되어 있어요.') : '아직 초대 주소를 만들지 않았어요.'}</p><div className="album-stage__actions"><SubtleButton onClick={() => navigate('/album/shared')}>공유 정보 관리</SubtleButton><SubtleButton onClick={() => navigate('/album/collect')}>사진 수집 계속하기</SubtleButton></div></section>
        <PhotoViewer photo={preview} onClose={() => setPreview(null)} />
      </AlbumPage>
    );
  }

  return (
    <AlbumPage title="가족과 함께 사진 모으기" intro="초대 주소를 가족에게 보내면, 가족이 로그인 없이 이름만 쓰고 사진을 올릴 수 있어요." onBack={() => navigate('/album/collect')} footer={<AlbumButton onClick={() => navigate('/album/shared/status')}>공동 수집 현황 보기</AlbumButton>}>
      <div className="album-stage__card"><h2>참여자 초대</h2><p>가족이 같은 앨범에 사진을 보태는 방식이에요. 주소는 7일 동안 쓸 수 있고, 한 사람당 사진 50장까지 올릴 수 있어요.</p></div>
      <section className="album-stage__section"><h2>공유 정보</h2>{url ? <><div className="album-stage__link" aria-label="초대 주소">{url}</div><p className="album-stage__muted">{expired ? '만료된 주소예요. 새 주소를 만들어 주세요.' : `${formatDate(inviteExpiresAt)}까지 사용할 수 있어요.`}</p></> : <p className="album-stage__muted">아직 초대 주소를 만들지 않았어요.</p>}<div className="album-stage__actions"><SubtleButton disabled={busy} onClick={makeInvite}>{busy ? '만드는 중…' : url ? '초대 주소 다시 만들기' : '초대 링크 만들기'}</SubtleButton><SubtleButton disabled={!url || expired} onClick={copyInvite}>링크 복사</SubtleButton><SubtleButton disabled={!url || expired} onClick={shareInvite}>공유하기</SubtleButton></div>{notice && <p className="album-flow__notice" role="status">{notice}</p>}</section>
    </AlbumPage>
  );
}
