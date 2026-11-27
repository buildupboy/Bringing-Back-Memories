import { useNavigate } from './albumNavigate.js';
import { AlbumButton, AlbumPage } from './AlbumUI.jsx';
import { albumDraft, useAlbumDraft } from './albumDraft.js';
import { SubtleButton } from './AlbumStage2UI.jsx';

const paths = { guide: '/album/collect', request: '/album/mail', review: '/album/mail/request', done: '/album/mail/review' };

export default function AlbumMailPage({ step = 'guide' }) {
  const navigate = useNavigate();
  const { mailRequest } = useAlbumDraft();
  const back = () => navigate(paths[step]);

  if (step === 'request') {
    return (
      <AlbumPage title="실물 사진 접수 정보" intro="접수에 필요한 기본 정보를 입력해 주세요." onBack={back} footer={<AlbumButton type="submit" form="album-mail-form">신청 내용 확인</AlbumButton>}>
        <form id="album-mail-form" className="album-stage__form" onSubmit={(event) => { event.preventDefault(); navigate('/album/mail/review'); }}>
          <label className="album-stage__field">신청자 이름<input required maxLength="40" autoComplete="name" value={mailRequest.name} onChange={(event) => albumDraft.setMailRequest('name', event.target.value)} placeholder="이름을 입력해 주세요" /></label>
          <label className="album-stage__field">연락처<input required type="tel" autoComplete="tel" maxLength="30" value={mailRequest.contact} onChange={(event) => albumDraft.setMailRequest('contact', event.target.value)} placeholder="연락 가능한 번호를 입력해 주세요" /></label>
          <label className="album-stage__field">사진 예상 수량<input required type="number" min="1" step="1" value={mailRequest.quantity} onChange={(event) => albumDraft.setMailRequest('quantity', event.target.value)} placeholder="예상 장수" /></label>
          <label className="album-stage__field">추가 요청사항 (선택)<textarea maxLength="500" value={mailRequest.note} onChange={(event) => albumDraft.setMailRequest('note', event.target.value)} placeholder="사진 상태나 궁금한 점을 적어 주세요" /></label>
        </form>
        <p className="album-flow__note">입력한 내용은 다음 화면에서 한 번 더 확인할 수 있어요.</p>
      </AlbumPage>
    );
  }

  if (step === 'review') {
    return (
      <AlbumPage title="접수 신청 내용 확인" intro="입력한 정보를 확인해 주세요." onBack={back} footer={<AlbumButton onClick={() => navigate('/album/mail/done')}>접수 요청하기</AlbumButton>}>
        <dl className="album-stage__review album-stage__card">
          <div><dt>신청자</dt><dd>{mailRequest.name || '입력 전'}</dd></div>
          <div><dt>연락처</dt><dd>{mailRequest.contact || '입력 전'}</dd></div>
          <div><dt>예상 수량</dt><dd>{mailRequest.quantity ? `${mailRequest.quantity}장` : '입력 전'}</dd></div>
          <div><dt>추가 요청</dt><dd>{mailRequest.note || '없음'}</dd></div>
        </dl>
        <SubtleButton onClick={() => navigate('/album/mail/request')}>정보 수정하기</SubtleButton>
        <p className="album-flow__note">접수 정보는 접수가 시작되기 전까지 전달되지 않아요.</p>
      </AlbumPage>
    );
  }

  if (step === 'done') {
    return (
      <AlbumPage title="접수 준비 중이에요" intro="실물 사진 접수는 아직 시작 전이에요." onBack={back} footer={<AlbumButton onClick={() => navigate('/album/collect')}>사진 수집 방법으로 돌아가기</AlbumButton>}>
        <div className="album-stage__card"><h2>접수가 시작되면 안내해 드릴게요</h2><p>입력하신 내용은 접수 시작 전까지 전달되지 않아요. 접수 주소와 배송 방법은 서비스가 열리면 이 화면에서 안내해 드려요.</p></div>
        <SubtleButton onClick={() => navigate('/album/upload')}>기기 사진도 추가하기</SubtleButton>
      </AlbumPage>
    );
  }

  return (
    <AlbumPage title="실물 사진 보내기" intro="오래된 인화 사진을 디지털 사진으로 남기는 방법을 알아보세요." onBack={back} footer={<AlbumButton onClick={() => navigate('/album/mail/request')}>접수 정보 입력하기</AlbumButton>}>
      <div className="album-stage__card"><h2>실물 사진 디지털화</h2><p>인화 사진을 안전하게 접수한 뒤 스캔하고, 디지털 사진으로 정리해 드리는 서비스예요. 스캔이 끝난 사진은 앨범에 담을 수 있어요.</p></div>
      <section className="album-stage__section"><h2>접수 절차</h2><ol className="album-stage__steps"><li>예상 사진 수량과 연락처를 입력해요.</li><li>신청 내용을 확인해요.</li><li>서비스 운영 준비 후 실제 발송 방법을 안내받아요.</li></ol></section>
      <div className="album-stage__card"><h2>사진 포장 및 발송 안내</h2><p>사진이 구겨지거나 젖지 않도록 평평한 봉투나 상자에 보관해 주세요. 발송 주소와 방법은 접수가 시작되면 안내해 드려요. 안내 전에는 사진을 보내지 말아 주세요.</p></div>
      <p className="album-flow__note">실물 사진 접수는 서비스 준비 중이에요.</p>
    </AlbumPage>
  );
}
