// Y-07 내 문의 — 남긴 문의와 답변 상태
import { Link } from 'react-router-dom';
import Icon from '../../components/common/Icon.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import '../../components/common/ui.css';
import { formatFullDate } from '../../utils/format.js';
import { useInquiries } from './useSupport.js';
import './SupportPage.css';

export default function InquiriesPage() {
  const query = useInquiries();
  return (
    <section className="page">
      <PageHeader title="내 문의" backTo="/my/support" />
      <QueryState query={query}>
        {(list) =>
          list.length === 0 ? (
            <div className="card inquiry-empty">
              <p className="text-strong">남긴 문의가 없어요</p>
              <p className="muted text-sm">궁금한 점이 있으면 1:1 문의로 남겨 주세요.</p>
            </div>
          ) : (
            <ul className="inquiry-list">
              {list.map((q) => (
                <li key={q.id}>
                  <Link to={`/my/support/inquiries/${q.id}`} className="card inquiry-list__item">
                    <span className="inquiry-list__head">
                      <span className="text-xs muted">
                        {q.typeLabel} · {formatFullDate(q.createdAt)}
                      </span>
                      <span className={`badge${q.status === 'answered' ? ' badge--ok' : ' badge--muted'}`}>{q.statusLabel}</span>
                    </span>
                    <span className="inquiry-list__title">
                      {q.title} <Icon name="chevron" size={14} />
                    </span>
                    {q.order && <span className="text-xs muted">주문 {q.order.orderNo}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          )
        }
      </QueryState>
      <Link to="/my/support/inquiry" className="btn btn--primary btn--block">
        새 문의 남기기
      </Link>
    </section>
  );
}
