// 결제 완료 — 굿즈픽(2차) C-05. 뒤로가기는 결제 화면이 아니라 홈으로 (중복 결제 방지).
import { useEffect } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import Icon from '../../components/common/Icon.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import '../../components/common/ui.css';
import { useOrder } from '../../features/checkout/queries.js';
import { formatDateTime, formatWon } from '../../utils/format.js';
import './CheckoutPage.css';

function Done({ order }) {
  const q = order.quote;
  return (
    <>
      <div className="co-done">
        <span className="co-done__icon" aria-hidden="true">
          <Icon name="check" size={28} strokeWidth={2.4} />
        </span>
        <p className="co-done__title">주문이 완료됐어요</p>
        <p className="co-done__desc">제작이 시작되면 내 기록에서 단계별로 보여드릴게요.</p>
      </div>

      <section className="card checkout-card" aria-labelledby="done-order">
        <div className="checkout-card__head">
          <h2 id="done-order" className="checkout-card__title">
            {order.title}
          </h2>
        </div>
        <dl className="co-sum">
          <div>
            <dt>주문 번호</dt>
            <dd>{order.orderNo}</dd>
          </div>
          {order.shipping && (
            <div>
              <dt>받는 분</dt>
              <dd>
                {order.shipping.name} · {order.shipping.address}
              </dd>
            </div>
          )}
        </dl>
      </section>

      <section className="card checkout-card" aria-labelledby="done-pay">
        <h2 id="done-pay" className="checkout-card__title">
          결제 요약
        </h2>
        <dl className="co-sum">
          {q?.couponDiscount > 0 && (
            <div className="is-discount">
              <dt>쿠폰 할인</dt>
              <dd>-{formatWon(q.couponDiscount)}</dd>
            </div>
          )}
          {q?.pointsUsed > 0 && (
            <div className="is-discount">
              <dt>적립금 사용</dt>
              <dd>-{formatWon(q.pointsUsed)}</dd>
            </div>
          )}
          <div>
            <dt>결제 수단</dt>
            <dd>{order.paymentMethodLabel}</dd>
          </div>
          <div>
            <dt>결제 일시</dt>
            <dd>{formatDateTime(order.paidAt)}</dd>
          </div>
          <div className="co-sum__total">
            <dt>결제 금액</dt>
            <dd>{formatWon(order.total)}</dd>
          </div>
        </dl>
        {q?.earnPoints > 0 && (
          <p className="co-earn">
            <Icon name="coin" size={14} /> {formatWon(q.earnPoints)} 적립됐어요
          </p>
        )}
      </section>

      <div className="btn-row">
        {order.projectId && (
          <Link to={`/records/${order.projectId}`} className="btn btn--primary" replace>
            진행 상황 보기
          </Link>
        )}
        <Link to={`/my/orders/${order.id}`} className="btn btn--plain">
          영수증 보기
        </Link>
        <Link to="/" className="btn btn--plain" replace>
          홈으로
        </Link>
      </div>
    </>
  );
}

export default function CheckoutCompletePage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const query = useOrder(orderId);

  // 브라우저 뒤로가기도 결제 화면 대신 홈으로 보낸다
  useEffect(() => {
    window.history.pushState(null, '', window.location.href);
    const onPop = () => navigate('/', { replace: true });
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [navigate]);

  return (
    <section className="page checkout">
      <PageHeader title="결제 완료" onBack={() => navigate('/', { replace: true })} />
      <QueryState query={query}>
        {(order) => (order.status === 'paid' ? <Done order={order} /> : <Navigate to={`/checkout/${orderId}`} replace />)}
      </QueryState>
    </section>
  );
}
