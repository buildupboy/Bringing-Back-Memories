import { Link } from 'react-router-dom';
import PagePlaceholder from '../../components/common/PagePlaceholder.jsx';

// TODO(MY): 내 정보(GET /api/v1/my/me), 가족 구성원, 주문 내역
export default function MyPage() {
  return (
    <PagePlaceholder title="MY" description="구현 예정">
      <Link to="/my/login" className="page__desc">
        로그인 →
      </Link>
      <Link to="/make/letter-book?tutorial=1" className="page__desc">
        서간집 소개 다시 보기 →
      </Link>
      <Link to="/anniversary" className="page__desc">
        기념일 준비 →
      </Link>
    </PagePlaceholder>
  );
}
