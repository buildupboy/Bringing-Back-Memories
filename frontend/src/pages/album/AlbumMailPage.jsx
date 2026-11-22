import { useNavigate } from 'react-router-dom';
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
        <p className="album-flow__note">입력 내용은 이 브라우저에서만 확인할 수 있어요. 실제 접수는 이루어지지 않습니다.</p>
      </AlbumPage>
    );
  }

  if (step === 'review') {
    return (
      <AlbumPage title="접수 신청 내용 확인" intro="입력한 정보를 확인해 주세요." onBack={back} footer={<AlbumButton onClick={() => navigate('/album/mail/done')}>데모 접수 완료</AlbumButton>}>
        <dl className="album-stage__review album-stage__card">
          <div><dt>신청자</dt><dd>{mailRequest.name || '입력 전'}</dd></div>
          <div><dt>연락처</dt><dd>{mailRequest.contact || '입력 전'}</dd></div>
          <div><dt>예상 수량</dt><dd>{mailRequest.quantity ? `${mailRequest.quantity}장` : '입력 전'}</dd></div>
          <div><dt>추가 요청</dt><dd>{mailRequest.note || '없음'}</dd></div>
        </dl>
        <SubtleButton onClick={() => navigate('/album/mail/request')}>정보 수정하기</SubtleButton>
        <p className="album-flow__note">이 단계는 화면 체험용입니다. 접수 정보가 RE에 전송되지 않습니다.</p>
      </AlbumPage>
    );
  }

  if (step === 'done') {
    return (
      <AlbumPage title="데모 접수 요청 완료" intro="실제 접수가 완료된 상태는 아니에요." onBack={back} footer={<AlbumButton onClick={() => navigate('/album/collect')}>사진 수집 방법으로 돌아가기</AlbumButton>}>
        <div className="album-stage__card"><h2>접수 흐름을 확인했어요</h2><p>현재 입력한 내용은 서버에 저장되거나 운영팀에 전달되지 않았어요. 실제 주소·배송 방법·접수 가능 여부는 서비스 준비 후 안내됩니다.</p></div>
        <SubtleButton onClick={() => navigate('/album/upload')}>기기 사진도 추가하기</SubtleButton>
      </AlbumPage>
    );
  }

  return (
    <AlbumPage title="실물 사진 보내기" intro="오래된 인화 사진을 디지털 사진으로 남기는 방법을 알아보세요." onBack={back} footer={<AlbumButton onClick={() => navigate('/album/mail/request')}>접수 정보 입력하기</AlbumButton>}>
      <div className="album-stage__card"><h2>실물 사진 디지털화</h2><p>인화 사진을 안전하게 접수한 뒤 스캔하고, 디지털 사진으로 정리하는 서비스입니다. 현재는 접수 화면만 체험할 수 있으며, 스캔 전 사진은 앨범 수록·AI 복원·자동 배치에 사용할 수 없어요.</p></div>
      <section className="album-stage__section"><h2>접수 절차</h2><ol className="album-stage__steps"><li>예상 사진 수량과 연락처를 입력해요.</li><li>신청 내용을 확인해요.</li><li>서비스 운영 준비 후 실제 발송 방법을 안내받아요.</li></ol></section>
      <div className="album-stage__card"><h2>사진 포장 및 발송 안내</h2><p>사진이 구겨지거나 젖지 않도록 평평한 봉투나 상자에 보관해 주세요. 실제 발송 주소, 배송비, 택배 방법은 아직 정해지지 않았으므로 사진을 보내지 마세요.</p></div>
      <p className="album-flow__note">이번 화면의 접수 버튼은 데모입니다. 실제 우편 접수나 스캔 작업은 진행되지 않아요.</p>
    </AlbumPage>
  );
}
