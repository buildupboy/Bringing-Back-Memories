// Y-11 적립금 — 잔액 바로 아래 소멸 예정 금액, 「이렇게 모여요」를 내역보다 위에.
//   잔액 · 소멸 예정 금액 · 적립 요율은 전부 서버 값.
import Icon from '../../components/common/Icon.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import Toggle from '../../components/common/Toggle.jsx';
import { formatMonthDay, formatWon } from '../../utils/format.js';
import PointHistoryRow from './components/PointHistoryRow.jsx';
import { usePointHistory, usePoints, useUpdatePointSettings } from './queries.js';
import './PointTab.css';

const ruleText = (r) =>
  r.amount !== undefined ? `${r.label} ${formatWon(r.amount)}` : `${r.label} ${Math.round(r.rate * 1000) / 10}%`;

function History() {
  const history = usePointHistory();
  if (history.isPending) return <p className="page__desc">불러오는 중…</p>;
  if (history.isError) {
    return (
      <p className="field__error" role="alert">
        {history.error.message}
      </p>
    );
  }
  const items = history.data.pages.flatMap((p) => p.items);
  return (
    <>
      {items.length === 0 ? (
        <p className="text-sm muted">아직 적립 내역이 없어요.</p>
      ) : (
        <ul className="point-history">
          {items.map((item) => (
            <PointHistoryRow key={item.id} item={item} />
          ))}
        </ul>
      )}
      {history.hasNextPage && (
        <button type="button" className="btn btn--plain btn--block" onClick={() => history.fetchNextPage()} disabled={history.isFetchingNextPage}>
          {history.isFetchingNextPage ? '불러오는 중…' : '더 보기'}
        </button>
      )}
    </>
  );
}

export default function PointTab({ toast }) {
  const query = usePoints();
  const update = useUpdatePointSettings();

  return (
    <div className="wallet-tab">
      <QueryState query={query}>
        {(p) => (
          <>
            <section className="card card--dark point-hero" aria-label="쓸 수 있는 적립금">
              <p className="point-hero__label on-dark-sub">쓸 수 있는 적립금</p>
              <p className="point-hero__balance">
                {p.balance.toLocaleString('ko-KR')}
                <span>원</span>
              </p>
              {p.expiringAmount > 0 && (
                <p className="point-hero__expiring">
                  <Icon name="clock" size={14} strokeWidth={2} />
                  <span>
                    {formatMonthDay(p.expiringAt)}에 <b>{formatWon(p.expiringAmount)}</b> 소멸 예정
                  </span>
                </p>
              )}
            </section>

            <section className="card">
              <h2 className="section-title">이렇게 모여요</h2>
              <div className="chip-row">
                {p.earnRules.map((r) => (
                  <span key={r.key} className="chip">
                    {ruleText(r)}
                  </span>
                ))}
              </div>
            </section>

            <section className="card">
              <h2 className="section-title">적립 내역</h2>
              <History />
            </section>

            <div className="card point-notice">
              <span className="point-notice__label">소멸 {p.noticeDaysBefore}일 전에 알려주기</span>
              <Toggle
                label={`소멸 ${p.noticeDaysBefore}일 전에 알려주기`}
                checked={p.notifyBeforeExpiry}
                disabled={update.isPending}
                onChange={(v) =>
                  update.mutate({ notifyBeforeExpiry: v }, { onError: (e) => toast.show(e.message) })
                }
              />
            </div>
            <p className="text-xs muted">적립금은 적립한 날부터 {Math.round(p.expireDays / 365)}년 동안 쓸 수 있어요. 먼저 소멸되는 적립금부터 써요.</p>
          </>
        )}
      </QueryState>
    </div>
  );
}
