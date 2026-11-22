import { useParams } from 'react-router-dom';
import PagePlaceholder from '../../components/common/PagePlaceholder.jsx';

// TODO(가족 공동 수집): 초대 링크, 수집 현황 (api/gather.api.js)
export default function GatherPage() {
  const { projectId } = useParams();
  return <PagePlaceholder title="가족 공동 수집" description={`projectId: ${projectId} — 구현 예정`} />;
}
