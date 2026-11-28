// Y-06 주문 내역 — 결제한 주문을 최근 순으로. 누르면 영수증.
import { Link } from 'react-router-dom';
import Icon from '../../components/common/Icon.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import '../../components/common/ui.css';
import { useOrders } from '../../features/checkout/queries.js';
import { formatFullDate, formatWon } from '../../utils/format.js';
import './OrdersPage.css';

export default function OrdersPage() {
  const query = useOrders();
  return (
    <section className="page">
      <PageHeader title="주문 내역" backTo="/my" />
      <QueryState query={query}>
        {(orders) =>
          orders.length === 0 ? (
            <div className="card orders-empty">
              <p className="text-strong">아직 결제한 주문이 없어요</p>
              <p className="muted text-sm">책을 만들고 결제하면 여기에서 영수증을 볼 수 있어요.</p>
            </div>
          ) : (
            <ul className="orders">
              {orders.map((o) => (
                <li key={o.id}>
                  <Link to={`/my/orders/${o.id}`} className="card orders__item">
                    <span className="orders__head">
                      <span className="text-sm muted">{formatFullDate(o.paidAt)}</span>
                      <span className={`badge${o.status === 'paid' ? '' : ' badge--muted'}`}>{o.statusLabel}</span>
                    </span>
                    <span className="orders__title">{o.title}</span>
                    <span className="text-sm muted">{[o.productLabel, o.summary].filter(Boolean).join(' · ')}</span>
                    <span className="orders__foot">
                      <span className="text-xs muted">주문 {o.orderNo}</span>
                      <span className="orders__total">
                        {formatWon(o.total)} <Icon name="chevron" size={14} />
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )
        }
      </QueryState>
    </section>
  );
}
