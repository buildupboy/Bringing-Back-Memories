import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlbumButton, AlbumPage } from './AlbumUI.jsx';
import { albumDraft, useAlbumDraft } from './albumDraft.js';
import { EmptyPhotos, PhotoGrid, PhotoViewer, SubtleButton } from './AlbumStage2UI.jsx';

const people = ['나', '엄마', '아빠', '동생'];

function demoUrl(code) {
  return `${window.location.origin}/album/shared?demo=${encodeURIComponent(code)}`;
}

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
  const { photos, inviteCode } = useAlbumDraft();
  const [notice, setNotice] = useState('');
  const [preview, setPreview] = useState(null);
  const url = inviteCode ? demoUrl(inviteCode) : '';
  const counts = Object.fromEntries(people.map((person) => [person, photos.filter((photo) => photo.participant === person).length]));
  const participantCount = people.filter((person) => counts[person] > 0).length;

  async function copyInvite() {
    if (!url) return;
    try { await copyText(url); setNotice('데모 주소를 복사했어요. 외부 사용자는 사진을 추가할 수 없어요.'); }
    catch { setNotice('자동 복사에 실패했어요. 주소를 길게 눌러 직접 복사해 주세요.'); }
  }

  async function shareInvite() {
    if (!url) return;
    if (navigator.share) {
      try { await navigator.share({ title: 'RE 사진첩 공동 수집 데모', text: '화면 체험용 주소입니다. 다른 사용자의 사진 업로드는 아직 지원하지 않아요.', url }); setNotice('데모 주소 공유 창을 열었어요.'); }
      catch (error) { if (error.name !== 'AbortError') await copyInvite(); }
    } else await copyInvite();
  }

  if (status) {
    return (
      <AlbumPage title="사진 수집 현황" intro="이 브라우저에서 모은 사진을 확인해 보세요." onBack={() => navigate('/album/shared')} footer={<AlbumButton disabled={!photos.length} onClick={() => navigate('/album/duplicates')}>중복 사진 확인하기</AlbumButton>}>
        <div className="album-stage__summary"><span>전체 수집 사진</span><strong>{photos.length}장</strong></div>
        <div className="album-stage__summary"><span>사진을 추가한 참여자</span><strong>{participantCount}명</strong></div>
        <section className="album-stage__section"><h2>참여자별 수집 현황</h2><div className="album-stage__people">{people.map((person) => <div key={person} className="album-stage__person"><span>{person}</span><strong>{counts[person]}장</strong></div>)}</div><p className="album-stage__muted">참여자 이름은 체험용 예시입니다. 실제 파일은 ‘나’, 예시 사진은 표시된 참여자로 집계돼요.</p></section>
        <section className="album-stage__section"><h2>모은 사진</h2>{photos.length ? <PhotoGrid photos={photos} onPreview={setPreview} /> : <EmptyPhotos />}</section>
        <section className="album-stage__section"><h2>공유 정보</h2><p className="album-stage__muted">{inviteCode ? '데모 주소가 준비되어 있어요. 외부 참여자는 접근하거나 사진을 추가할 수 없어요.' : '아직 데모 주소를 만들지 않았어요.'}</p><div className="album-stage__actions"><SubtleButton onClick={() => navigate('/album/shared')}>공유 정보 관리</SubtleButton><SubtleButton onClick={() => navigate('/album/collect')}>사진 수집 계속하기</SubtleButton></div></section>
        <PhotoViewer photo={preview} onClose={() => setPreview(null)} />
      </AlbumPage>
    );
  }

  return (
    <AlbumPage title="가족과 함께 사진 모으기" intro="가족과 추억을 함께 모으는 기능을 미리 살펴보세요." onBack={() => navigate('/album/collect')} footer={<AlbumButton onClick={() => navigate('/album/shared/status')}>공동 수집 현황 보기</AlbumButton>}>
      <div className="album-stage__card"><h2>참여자 초대</h2><p>가족이 같은 앨범에 사진을 보태는 방식입니다. 지금은 서버가 없어 이 브라우저에서만 화면을 체험할 수 있어요.</p></div>
      <section className="album-stage__section"><h2>공유 정보</h2>{url ? <><div className="album-stage__link" aria-label="데모 공유 주소">{url}</div><p className="album-stage__muted">이 주소는 데모용입니다. 실제 초대나 외부 업로드가 되지 않아요.</p></> : <p className="album-stage__muted">아직 데모 주소를 만들지 않았어요.</p>}<div className="album-stage__actions"><SubtleButton onClick={() => { albumDraft.createInvite(); setNotice('화면 체험용 주소를 만들었어요. 실제 초대는 되지 않아요.'); }}>{url ? '데모 주소 다시 만들기' : '데모 공유 링크 만들기'}</SubtleButton><SubtleButton disabled={!url} onClick={copyInvite}>링크 복사</SubtleButton><SubtleButton disabled={!url} onClick={shareInvite}>공유하기</SubtleButton></div>{notice && <p className="album-flow__notice" role="status">{notice}</p>}</section>
      <div className="album-stage__card"><h2>사진을 더 모으고 싶다면</h2><p>직접 업로드한 사진은 같은 앨범의 수집 목록에 쌓여요. 실제 가족 업로드는 추후 지원합니다.</p><SubtleButton onClick={() => navigate('/album/upload')}>내 사진 추가하기</SubtleButton></div>
    </AlbumPage>
  );
}
