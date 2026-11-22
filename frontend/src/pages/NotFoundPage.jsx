import { Link } from 'react-router-dom';
import PagePlaceholder from '../components/common/PagePlaceholder.jsx';

export default function NotFoundPage() {
  return (
    <PagePlaceholder title="페이지를 찾을 수 없어요" description="주소를 다시 확인해 주세요.">
      <Link to="/" className="page__desc">
        홈으로 →
      </Link>
    </PagePlaceholder>
  );
}
