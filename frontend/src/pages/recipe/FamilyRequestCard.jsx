// 「함께 모으기」 카드 — 레시피 만드는 방법을 고르는 화면 아래에 하나만 둔다.
// 예전의 「링크 보내기」(링크 복사·공유창)는 없애고, 사진첩처럼 초대 링크를 받은 가족이 직접 자료를 올리는 화면으로 연결한다.
import { useLocation, useNavigate } from 'react-router-dom';
import { Btn } from './ui.jsx';

export default function FamilyRequestCard() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return (
    <div className="r-card r-card--cream">
      <b>가족과 함께 모으기</b>
      <p className="r-small" style={{ margin: '4px 0 10px' }}>링크를 받은 가족이 로그인 없이 요리 영상, 녹음, 손글씨 메모, 책에 넣을 사진을 직접 올려요. 모인 자료는 레시피에 바로 담을 수 있어요</p>
      <Btn kind="line" small onClick={() => navigate('/recipe/gather', { state: { from: pathname } })}>함께 모으기</Btn>
    </div>
  );
}
