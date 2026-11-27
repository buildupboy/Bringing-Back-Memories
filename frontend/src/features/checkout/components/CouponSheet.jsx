// 쿠폰 선택 (굿즈픽 C-02) — 주문 하나에 쿠폰 한 장.
//   쓸 수 없는 쿠폰도 숨기지 않고 사유를 보여준다. 할인액 · 사유 · 최대 할인은 전부 서버 값.
import { useState } from 'react';
import BottomSheet from '../../../components/common/BottomSheet.jsx';
import { formatDot, formatWon } from '../../../utils/format.js';

export default function CouponSheet({ open, coupons, selectedId, itemsAmount, onClose, onApply }) {
  const [picked, setPicked] = useState(selectedId);
  const choice = coupons.find((c) => c.id === picked);

  return (
    <BottomSheet open={open} onClose={onClose} title="쿠폰 선택">
      <p className="coupon-sheet__summary">주문 금액 {formatWon(itemsAmount)}</p>
      <ul className="coupon-sheet__list" role="radiogroup" aria-label="쿠폰">
        <li>
          <label className={`coupon-opt${picked === null ? ' is-selected' : ''}`}>
            <input type="radio" name="coupon" checked={picked === null} onChange={() => setPicked(null)} />
            <span className="coupon-opt__body">
              <span className="coupon-opt__name">적용 안 함</span>
            </span>
          </label>
        </li>
        {coupons.map((c) => (
          <li key={c.id}>
            <label className={`coupon-opt${picked === c.id ? ' is-selected' : ''}${c.usable ? '' : ' is-disabled'}`}>
              <input
                type="radio"
                name="coupon"
                checked={picked === c.id}
                disabled={!c.usable}
                onChange={() => setPicked(c.id)}
              />
              <span className="coupon-opt__body">
                <span className="coupon-opt__name">
                  {c.name}
                  {c.isBest && <span className="badge badge--solid coupon-opt__best">최대 할인</span>}
                </span>
                <span className="coupon-opt__cond">
                  {c.conditionText} · {formatDot(c.expiresAt)}까지
                </span>
                {!c.usable && <span className="coupon-opt__reason">{c.unusableReason}</span>}
              </span>
              {c.usable && <span className="coupon-opt__discount">-{formatWon(c.discount)}</span>}
            </label>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn--primary btn--block" onClick={() => onApply(picked)}>
        {choice ? `${formatWon(choice.discount)} 할인 적용` : '쿠폰 없이 결제'}
      </button>
    </BottomSheet>
  );
}
