// G-01 공동 수집 현황 — 함께 모으기 (가족 · 연인 · 친구 누구든)
//   숫자 세 개를 나란히 두는 이유: 중복 제거가 실제로 얼마나 줄였는지 보여주기 위함 (스캔 · 복원은 장당 비용)
//   화면 내용은 사진첩 「사진 수집 현황」과 같은 조각(features/gather/GatherSummaryView)을 쓴다.
import { Link, useParams } from 'react-router-dom';
import Icon from '../../components/common/Icon.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import Toast, { useToast } from '../../components/common/Toast.jsx';
import '../../components/common/ui.css';
import GatherSummaryView from '../../features/gather/GatherSummaryView.jsx';
import { useGatherShare, useGatherSummary } from './useGather.js';
import './GatherPage.css';

export default function GatherPage() {
  const { projectId } = useParams();
  const query = useGatherSummary(projectId);
  const toast = useToast();
  const share = useGatherShare(projectId, (message) => toast.show(message));

  return (
    <section className="page page--with-action-bar">
      <PageHeader title="함께 모으기" backTo="/records" right={query.data?.project.title} />
      <QueryState query={query}>
        {(s) => (
          <>
            <GatherSummaryView
              summary={s}
              duplicatesTo={`/gather/${projectId}/duplicates`}
              manageTo={`/gather/${projectId}/invite`}
              onShare={share.onShare}
              onCopy={share.onCopy}
              sharing={share.pending}
            />

            {/* 최종 선별 · 제작 시작은 제작 파트 화면에서 한다 */}
            <div className="action-bar">
              <Link to={`/product/photo-album?projectId=${projectId}`} className="btn btn--primary">
                {s.totals.selected > 0 ? `${s.totals.selected}장으로 앨범 만들기` : '사진 고르러 가기'}
                <Icon name="chevron" size={16} />
              </Link>
            </div>
          </>
        )}
      </QueryState>
      <Toast state={toast} />
    </section>
  );
}
