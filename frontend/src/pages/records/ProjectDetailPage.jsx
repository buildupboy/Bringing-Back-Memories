import { Link, useParams } from 'react-router-dom';
import PagePlaceholder from '../../components/common/PagePlaceholder.jsx';

// TODO(내 기록): GET /api/v1/projects/:projectId
export default function ProjectDetailPage() {
  const { projectId } = useParams();

  return (
    <PagePlaceholder title="프로젝트 상세" description={`projectId: ${projectId} — 구현 예정`}>
      <Link to={`/gather/${projectId}`} className="page__desc">
        가족 공동 수집으로 →
      </Link>
    </PagePlaceholder>
  );
}
