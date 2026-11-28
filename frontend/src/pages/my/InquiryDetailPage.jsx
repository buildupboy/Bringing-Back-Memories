// Y-07 문의 상세 — 내가 남긴 내용과 답변
import { Link, useLocation, useParams } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import '../../components/common/ui.css';
import { formatDateTime } from '../../utils/format.js';
import { returnTo } from '../../utils/returnTo.js';
import { useDemoAnswer, useInquiry } from './useSupport.js';
import './SupportPage.css';

export default function InquiryDetailPage() {
  const { inquiryId } = useParams();
  const location = useLocation();
  const query = useInquiry(inquiryId);
  const demo = useDemoAnswer();

  return (
    <section className="page">
      <PageHeader title="문의 내용" backTo={returnTo(location, '/my/support/inquiries')} />
      <QueryState query={query}>
        {(q) => (
          <>
            <section className="card inquiry-detail">
              <p className="inquiry-list__head">
                <span className="text-xs muted">
                  {q.typeLabel} · {formatDateTime(q.createdAt)}
                </span>
                <span className={`badge${q.status === 'answered' ? ' badge--ok' : ' badge--muted'}`}>{q.statusLabel}</span>
              </p>
              <h2 className="card__title">{q.title}</h2>
              {(q.order || q.project) && (
                <p className="text-sm muted">
                  {q.order ? `주문 ${q.order.orderNo} · ${q.order.title}` : q.project.title}
                  {q.project && (
                    <>
                      {' · '}
                      <Link to={`/records/${q.project.id}`}>진행 상황</Link>
                    </>
                  )}
                </p>
              )}
              <p className="inquiry-detail__body">{q.content}</p>
            </section>

            {q.answer ? (
              <section className="card card--soft inquiry-detail">
                <p className="text-xs muted">RE 고객센터 · {formatDateTime(q.answeredAt)}</p>
                <p className="inquiry-detail__body">{q.answer}</p>
              </section>
            ) : (
              <div className="notice" role="status">
                <p>담당자가 확인하고 있어요. 영업일 기준 24시간 안에 답변드릴게요.</p>
              </div>
            )}

            {import.meta.env.DEV && !q.answer && (
              <button
                type="button"
                className="btn btn--plain btn--sm"
                disabled={demo.isPending}
                onClick={() => demo.mutate(q.id)}
              >
                시연: 운영자 답변 받기
              </button>
            )}
          </>
        )}
      </QueryState>
    </section>
  );
}
