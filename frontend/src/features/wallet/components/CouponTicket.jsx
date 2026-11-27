// 쿠폰 한 장. 할인 값 · 조건 문구 · 남은 날짜는 서버가 준 값을 그대로 보여준다.
//   만료 임박(서버의 expiringSoon)은 테두리와 날짜를 붉게.
import { formatMonthDay } from '../../../utils/format.js';
import './CouponTicket.css';

const STATUS_TEXT = { used: '사용함', expired: '만료' };

export default function CouponTicket({ coupon }) {
  const inactive = coupon.status !== 'available';
  const value =
    coupon.discountType === 'percent'
      ? { num: coupon.discountValue.toLocaleString('ko-KR'), unit: '%' }
      : { num: coupon.discountValue.toLocaleString('ko-KR'), unit: '원' };

  let dateText = `${formatMonthDay(coupon.expiresAt)}까지`;
  if (coupon.expiringSoon) dateText += ` · ${coupon.daysLeft}일 남음`;
  if (coupon.status === 'used') dateText = `${formatMonthDay(coupon.usedAt)} 사용${coupon.usedFor ? ` · ${coupon.usedFor}` : ''}`;
  if (coupon.status === 'expired') dateText = `${formatMonthDay(coupon.expiresAt)} 만료`;

  return (
    <article
      className={`coupon${coupon.expiringSoon ? ' is-expiring' : ''}${inactive ? ' is-inactive' : ''}`}
      aria-label={`${coupon.name} ${value.num}${value.unit} 할인`}
    >
      <div className="coupon__value">
        <span className="coupon__num">{value.num}</span>
        <span className="coupon__unit">{value.unit}</span>
      </div>
      <div className="coupon__body">
        <p className="coupon__name">
          {coupon.name}
          {inactive && <span className="badge badge--muted">{STATUS_TEXT[coupon.status]}</span>}
        </p>
        <p className="coupon__cond">{coupon.conditionText}</p>
        <p className="coupon__date">{dateText}</p>
      </div>
    </article>
  );
}
