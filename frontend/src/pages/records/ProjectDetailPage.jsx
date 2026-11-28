// N-02 프로젝트 상세 · 주문 추적 — 지금 어디까지 왔는지, 왜 시간이 걸리는지 보여준다.
import { Link, useParams } from 'react-router-dom';
import Icon from '../../components/common/Icon.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import ProgressBar from '../../components/common/ProgressBar.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import Toast, { useToast } from '../../components/common/Toast.jsx';
import '../../components/common/ui.css';
import { formatDday, formatMonthDay } from '../../utils/format.js';
import StepTimeline from './StepTimeline.jsx';
import { todoLink, useDemoAdvance, useProject } from './useRecords.js';
import './ProjectDetailPage.css';

export default function ProjectDetailPage() {
  const { projectId } = useParams();
  const query = useProject(projectId);
  const toast = useToast();
  const advance = useDemoAdvance(projectId);

  return (
    <section className="page">
      <PageHeader
        title="주문 추적"
        backTo="/records"
        right={query.data?.orderNo ? `주문 ${query.data.orderNo}` : null}
      />
      <QueryState query={query}>
        {(p) => (
          <>
            <section className="card card--dark tracking-hero">
              <p className="tracking-hero__eyebrow on-dark-accent">
                {[p.title, p.intakeLabel].filter(Boolean).join(' · ')}
              </p>
              <p className="tracking-hero__headline">{p.headline}</p>
              <p className="tracking-hero__sub on-dark-sub">
                {[p.currentStep?.progressText, p.expectedArrivalAt && `${formatMonthDay(p.expectedArrivalAt)} 도착 예정`]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              <div className="tracking-hero__progress">
                <ProgressBar
                  tone="on-dark"
                  value={p.progress.done / p.progress.total}
                  label={`${p.progress.done} / ${p.progress.total}단계`}
                />
              </div>
            </section>

            {p.todos.map((todo) => (
              <Link key={todo.type} to={todoLink(todo)} className="row-link card--alert">
                <Icon name={todo.type === 'proof' ? 'proof' : 'question'} className="row-link__icon" />
                <span className="row-link__body">
                  <span className="row-link__title">
                    {todo.title} {todo.dday !== null && <span className="badge badge--danger">{formatDday(todo.dday)}</span>}
                  </span>
                  <span className="row-link__desc">{todo.description}</span>
                </span>
                <span className="btn btn--primary btn--sm">확인하기</span>
              </Link>
            ))}

            <section className="card">
              <h2 className="section-title">제작 단계</h2>
              <StepTimeline steps={p.steps} variant="full" projectId={p.id} projectStatus={p.status} />
            </section>

            {/* AI 복원과 전문가 검수를 나눠 보여주는 이유 — "왜 2주나 걸리나"에 대한 답 */}
            {p.steps.some((s) => s.key === 'expert_review') && (
              <p className="tracking-why">
                <Icon name="info" size={16} />
                AI가 1차로 복원한 뒤 전문가가 한 장씩 다시 다듬어요. 그래서 2주 정도 걸려요.
              </p>
            )}

            <div className="row-stack">
              {p.proof && (
                <Link to={`/records/${p.id}/proof`} className="row-link">
                  <Icon name="proof" className="row-link__icon" />
                  <span className="row-link__body">
                    <span className="row-link__title">시안 보기</span>
                    <span className="row-link__desc">
                      {p.status === 'awaiting_approval' ? '확인하고 승인해 주세요' : '지금까지 받은 시안과 요청 내역'}
                    </span>
                  </span>
                  <Icon name="chevron" size={16} className="row-link__chevron" />
                </Link>
              )}
              {p.hasIntakeRecord && (
                <Link to={`/records/${p.id}/intake`} className="row-link">
                  <Icon name="box" className="row-link__icon" />
                  <span className="row-link__body">
                    <span className="row-link__title">원본 인수 확인서</span>
                    <span className="row-link__desc">맡기신 원본이 어디에 어떻게 있는지</span>
                  </span>
                  <Icon name="chevron" size={16} className="row-link__chevron" />
                </Link>
              )}
              {/* 가족과 함께 모으기 — 사진첩은 만드는 중(draft)에도 모을 수 있다 (사진첩 화면과 같은 데이터) */}
              {(p.status === 'collecting' || (p.status === 'draft' && p.productType === 'photo-album')) && (
                <Link to={`/gather/${p.id}`} className="row-link">
                  <Icon name="people" className="row-link__icon" />
                  <span className="row-link__body">
                    <span className="row-link__title">가족과 함께 모으기</span>
                    <span className="row-link__desc">수집 현황 · 초대 링크</span>
                  </span>
                  <Icon name="chevron" size={16} className="row-link__chevron" />
                </Link>
              )}
            </div>

            {/* TODO(결제 · 배송 파트): 배송 조회 화면이 생기면 연결 */}
            <div className="btn-row">
              <button
                type="button"
                className="btn btn--plain"
                disabled={!p.canTrackShipping}
                onClick={() => toast.show('배송이 시작되면 송장 번호로 조회할 수 있어요')}
              >
                배송 조회
              </button>
              {p.hasReceipt ? (
                <Link to={`/my/orders/${p.orderId}`} state={{ from: `/records/${p.id}` }} className="btn btn--plain">
                  영수증
                </Link>
              ) : (
                <button type="button" className="btn btn--plain" disabled>
                  영수증
                </button>
              )}
              <Link to={`/my/support/inquiry?projectId=${p.id}`} state={{ from: `/records/${p.id}` }} className="btn btn--plain">
                문의하기
              </Link>
            </div>

            {/* [시연 전용] 운영자 화면이 없어서, 제작 단계를 한 칸씩 진행시킨다. 고객이 할 단계(시안 · 계량)는 넘기지 않는다. */}
            {import.meta.env.DEV && p.currentStep && !p.currentStep.needsCustomer && (
              <button
                type="button"
                className="btn btn--plain btn--sm"
                disabled={advance.isPending}
                onClick={() =>
                  advance.mutate(undefined, {
                    onSuccess: (next) => toast.show(`「${next.currentStep?.label ?? '완료'}」 단계로 넘어갔어요`),
                    onError: (e) => toast.show(e.message),
                  })
                }
              >
                시연: 다음 제작 단계로
              </button>
            )}
          </>
        )}
      </QueryState>
      <Toast state={toast} />
    </section>
  );
}
