import { useNavigate } from 'react-router-dom';
import { AlbumButton, AlbumPage } from './AlbumUI.jsx';
import { albumDraft, useAlbumDraft } from './albumDraft.js';

const currentYear = new Date().getFullYear();

export default function AlbumRecurringPage() {
  const navigate = useNavigate();
  const { recurring: form } = useAlbumDraft();

  function update(field, value) {
    albumDraft.setRecurring(field, value);
  }

  function submit(event) {
    event.preventDefault();
    albumDraft.setMode('recurring');
    navigate('/album/collect');
  }

  return (
    <AlbumPage title="정기 앨범 설정" intro="기록을 시작할 정보를 알려주세요." onBack={() => navigate('/album/method')} footer={<AlbumButton type="submit" form="album-recurring-form">사진 모으기 시작</AlbumButton>}>
      <form id="album-recurring-form" className="album-recurring__form" onSubmit={submit}>
        <label className="album-recurring__field">기록 대상 이름<input required type="text" maxLength="40" placeholder="이름을 입력해 주세요" value={form.name} onChange={(event) => update('name', event.target.value)} /></label>
        <label className="album-recurring__field">생년월일 또는 기록 시작일<input required type="date" value={form.startDate} onChange={(event) => update('startDate', event.target.value)} /></label>
        <label className="album-recurring__field">제작 주기<select value={form.cycle} onChange={(event) => update('cycle', event.target.value)}><option>매월</option><option>3개월마다</option><option>6개월마다</option><option>매년</option></select></label>
        <label className="album-recurring__field">첫 번째 기록 연도<input required type="number" min="1900" max={currentYear + 5} value={form.firstYear} onChange={(event) => update('firstYear', event.target.value)} /></label>
        <label className="album-recurring__switch-row"><span><strong>사진 추가 알림</strong><small>사진을 꾸준히 모을 수 있도록 알려드려요.</small></span><input type="checkbox" checked={form.notification} onChange={(event) => update('notification', event.target.checked)} /><span className="album-recurring__switch" aria-hidden="true" /></label>
      </form>
      <p className="album-flow__note">설정은 현재 브라우저에서만 유지돼요. 실제 알림 발송과 정기 제작은 아직 연결되지 않았어요.</p>
    </AlbumPage>
  );
}
