// Y-06 영수증 — 주문 하나의 결제 내역. 금액은 결제할 때 서버가 계산해 둔 값 그대로 보여준다.
//   카드 번호는 끝 4자리까지만 (결제 수단 이름에 이미 들어 있다).
import { Link, useLocation, useParams } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import '../../components/common/ui.css';
import { useOrder } from '../../features/checkout/queries.js';
import { formatDateTime, formatWon } from '../../utils/format.js';
import { returnTo } from '../../utils/returnTo.js';
import '../checkout/CheckoutPage.css';
import './OrdersPage.css';

const STATUS_TEXT = { paid: '결제 완료', canceled: '결제 취소' };

function Row({ label, value, discount = false }) {
  return (
    <div className={discount ? 'is-discount' : undefined}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function Receipt({ order }) {
  const q = order.quote ?? {};
  const total = order.total ?? q.total;
  return (
    <>
      <div className="receipt__lead">
        <p className="text-sm muted">{STATUS_TEXT[order.status] ?? '결제 전'}</p>
        <p className="receipt__total">{formatWon(total)}</p>
        {order.paidAt && <p className="text-sm muted">{formatDateTime(order.paidAt)}</p>}
      </div>

      <section className="card checkout-card" aria-labelledby="rc-items">
        <h2 id="rc-items" className="checkout-card__title">
          주문 상품
        </h2>
        {order.items.map((item, i) => (
          <div key={i} className="receipt__item">
            <span>
              <span className="receipt__item-title">{item.title}</span>
              <br />
              <span className="muted">
                {item.productLabel} · {item.label} · {item.quantity}권
              </span>
            </span>
            <span>{formatWon(item.amount)}</span>
          </div>
        ))}
      </section>

      <section className="card checkout-card" aria-labelledby="rc-pay">
        <h2 id="rc-pay" className="checkout-card__title">
          결제 내역
        </h2>
        <dl className="co-sum">
          <Row label="상품 금액" value={formatWon(q.itemsAmount)} />
          <Row label="배송비" value={q.shippingFee ? formatWon(q.shippingFee) : '무료'} />
          {q.couponDiscount > 0 && (
            <Row
              label={`쿠폰 할인${q.coupon?.name ? ` (${q.coupon.name})` : ''}`}
              value={`-${formatWon(q.couponDiscount)}`}
              discount
            />
          )}
          {q.pointsUsed > 0 && <Row label="적립금 사용" value={`-${formatWon(q.pointsUsed)}`} discount />}
          <div className="co-sum__total">
            <dt>총 결제 금액</dt>
            <dd>{formatWon(total)}</dd>
          </div>
        </dl>
      </section>

      <section className="card checkout-card" aria-labelledby="rc-info">
        <h2 id="rc-info" className="checkout-card__title">
          결제 정보
        </h2>
        <dl className="co-sum">
          <Row label="주문 번호" value={order.orderNo ?? '-'} />
          <Row label="결제 수단" value={order.paymentMethodLabel ?? '-'} />
          {order.approvalNo && <Row label="승인 번호" value={order.approvalNo} />}
          {order.paidAt && <Row label="결제 일시" value={formatDateTime(order.paidAt)} />}
          {order.buyer?.email && <Row label="주문자" value={order.buyer.email} />}
        </dl>
      </section>

      {order.shipping && (
        <section className="card checkout-card" aria-labelledby="rc-ship">
          <h2 id="rc-ship" className="checkout-card__title">
            배송지
          </h2>
          <dl className="co-sum">
            <Row label="받는 분" value={`${order.shipping.name} · ${order.shipping.phone}`} />
            <Row label="주소" value={[order.shipping.address, order.shipping.addressDetail].filter(Boolean).join(' ')} />
            {order.shipping.memo && <Row label="요청사항" value={order.shipping.memo} />}
          </dl>
        </section>
      )}

      <p className="receipt__note">
        판매자 {order.seller?.name} · 사업자 {order.seller?.businessNo} · 문의 {order.seller?.contact}
        <br />
        이 영수증은 결제 확인용이에요. 세금계산서 · 현금영수증은 고객센터로 문의해 주세요.
      </p>

      <div className="btn-row receipt__actions">
        {order.projectId && (
          <Link to={`/records/${order.projectId}`} className="btn btn--primary">
            진행 상황 보기
          </Link>
        )}
        <button type="button" className="btn btn--plain" onClick={() => window.print()}>
          인쇄 · PDF 저장
        </button>
        <Link to={`/my/support/inquiry?orderId=${order.id}`} className="btn btn--plain">
          이 주문 문의하기
        </Link>
      </div>
    </>
  );
}

export default function ReceiptPage() {
  const { orderId } = useParams();
  const location = useLocation();
  const query = useOrder(orderId);
  return (
    <section className="page">
      <PageHeader title="영수증" backTo={returnTo(location, '/my/orders')} />
      <QueryState query={query}>{(order) => <Receipt order={order} />}</QueryState>
    </section>
  );
}
