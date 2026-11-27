// Y-10 쿠폰 — 「지금 쓸 수 있는 곳」이 이 화면의 핵심. 보유 쿠폰으로 지금 결제할 수 있는 제안과 다시 만들기를 바로 연결.
//   할인 금액(finalPrice)은 서버가 계산한 값만 보여준다.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../components/common/Icon.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import { formatWon } from '../../utils/format.js';
import CouponTicket from './components/CouponTicket.jsx';
import { useCoupons, useRegisterCoupon } from './queries.js';
import './CouponTab.css';

function RegisterForm({ toast }) {
  const register = useRegisterCoupon();
  const [code, setCode] = useState('');
  const [error, setError] = useState(null);

  return (
    <form
      className="coupon-register"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        if (!code.trim()) return setError('쿠폰 번호를 입력해 주세요.');
        register.mutate(code, {
          onSuccess: (c) => {
            setCode('');
            toast.show(`「${c.name}」 쿠폰을 받았어요`);
          },
          onError: (err) => setError(err.message),
        });
      }}
    >
      <div className="coupon-register__row">
        <label className="sr-only" htmlFor="coupon-code">
          쿠폰 번호
        </label>
        <input
          id="coupon-code"
          className="input"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="쿠폰 번호 입력"
          autoComplete="off"
          autoCapitalize="characters"
          maxLength={30}
        />
        <button type="submit" className="btn coupon-register__btn" disabled={register.isPending}>
          등록
        </button>
      </div>
      {error && (
        <p className="field__error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

function UsablePlaces({ places }) {
  if (places.length === 0) return null;
  return (
    <section className="card usable">
      <h2 className="section-title">지금 쓸 수 있는 곳</h2>
      <ul>
        {places.map((p) => (
          <li key={p.key}>
            <Link to={p.to} className="usable__row">
              <span className="usable__body">
                <span className="usable__label">{p.label}</span>
                {p.bestCoupon && <span className="usable__coupon">{p.bestCoupon.couponName} 적용 시</span>}
              </span>
              <span className="usable__price">
                {p.bestCoupon && <s className="muted">{formatWon(p.price)}</s>}
                <b>{formatWon(p.finalPrice)}</b>
              </span>
              <Icon name="chevron" size={15} className="usable__chevron" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function CouponTab({ toast }) {
  const [status, setStatus] = useState('available');
  const query = useCoupons(status);
  const counts = query.data?.counts;

  return (
    <div className="wallet-tab">
      <RegisterForm toast={toast} />

      <div className="coupon-filter" role="tablist" aria-label="쿠폰 상태">
        {[
          ['available', '사용 가능', counts?.available],
          ['used', '사용함 · 만료', counts?.used],
        ].map(([key, label, n]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={status === key}
            className={`coupon-filter__btn${status === key ? ' is-active' : ''}`}
            onClick={() => setStatus(key)}
          >
            {label}
            {n !== undefined && ` ${n}`}
          </button>
        ))}
      </div>

      <QueryState query={query}>
        {({ items, usablePlaces }) => (
          <>
            {items.length === 0 ? (
              <p className="notice text-sm">{status === 'available' ? '지금 쓸 수 있는 쿠폰이 없어요.' : '사용했거나 만료된 쿠폰이 없어요.'}</p>
            ) : (
              <div className="coupon-list">
                {items.map((c) => (
                  <CouponTicket key={c.id} coupon={c} />
                ))}
              </div>
            )}
            <UsablePlaces places={usablePlaces} />
          </>
        )}
      </QueryState>
    </div>
  );
}
