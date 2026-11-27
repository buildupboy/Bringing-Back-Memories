// 결제 — 굿즈픽(2차) C-01 결제 화면을 RE 에 맞게 옮겼다 (매장 · 픽업 · 재고 대신 배송지).
//   순서: 주문 상품 → 배송지 → 할인(쿠폰 · 적립금) → 결제 수단 → 결제 금액 → 동의 → [n원 결제하기]
//   모든 숫자는 서버 quote 결과다. 쿠폰 · 적립금을 바꾸면 서버에 다시 계산을 맡긴다.
import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import Icon from '../../components/common/Icon.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import Toast, { useToast } from '../../components/common/Toast.jsx';
import '../../components/common/ui.css';
import { isShippingComplete } from '../../features/address/AddressForm.jsx';
import AddressPickerSheet from '../../features/address/AddressPickerSheet.jsx';
import CouponSheet from '../../features/checkout/components/CouponSheet.jsx';
import { checkoutKeys, useCheckout, usePay, useQuote } from '../../features/checkout/queries.js';
import AddPaymentMethodSheet from '../../features/wallet/components/AddPaymentMethodSheet.jsx';
import { methodTitle, ProviderMark } from '../../features/wallet/components/PaymentMethodCard.jsx';
import { formatWon } from '../../utils/format.js';
import './CheckoutPage.css';

const CUSTOM_MEMO = '__custom__';

function OrderItems({ items }) {
  return (
    <section className="card checkout-card" aria-labelledby="co-items">
      <h2 id="co-items" className="checkout-card__title">
        주문 상품
      </h2>
      {items.map((item, i) => (
        <div key={i} className="co-item">
          <span className={`co-item__cover co-item__cover--tone-${item.coverTone % 3}`} aria-hidden="true" />
          <div className="co-item__body">
            <p className="co-item__title">{item.title}</p>
            <p className="co-item__meta">
              {item.productLabel} · {item.label} · {item.quantity}권
            </p>
          </div>
          <p className="co-item__price">{formatWon(item.amount)}</p>
        </div>
      ))}
    </section>
  );
}

function ShippingSection({ shipping, addresses, onEdit, memo, onMemo, presets, memoMax }) {
  const custom = memo.mode === CUSTOM_MEMO;
  const saved = addresses.find((a) => a.id === shipping.addressId);
  return (
    <section className="card checkout-card" aria-labelledby="co-ship">
      <div className="checkout-card__head">
        <h2 id="co-ship" className="checkout-card__title">
          배송지
        </h2>
        {isShippingComplete(shipping) && (
          <button type="button" className="checkout-link" onClick={onEdit}>
            변경
          </button>
        )}
      </div>
      {isShippingComplete(shipping) ? (
        <div className="co-ship">
          {saved?.label && (
            <p className="co-ship__label">
              {saved.label}
              {saved.isDefault && <span className="badge badge--muted">기본</span>}
            </p>
          )}
          <p className="co-ship__who">
            {shipping.name} · {shipping.phone}
          </p>
          <p className="co-ship__addr">
            {shipping.address}
            {shipping.addressDetail ? ` ${shipping.addressDetail}` : ''}
          </p>
        </div>
      ) : (
        <button type="button" className="btn btn--outline btn--block" onClick={onEdit}>
          <Icon name="plus" size={16} /> {addresses.length ? '저장된 배송지에서 고르기' : '받을 주소 입력하기'}
        </button>
      )}

      <div className="co-memo">
        <span className="field__label">배송 요청사항</span>
        <div className="chip-row" role="radiogroup" aria-label="배송 요청사항">
          {presets.map((p) => (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={memo.mode === p}
              className={`chip co-chip${memo.mode === p ? ' is-on' : ''}`}
              onClick={() => onMemo({ mode: memo.mode === p ? null : p, text: '' })}
            >
              {p}
            </button>
          ))}
          <button
            type="button"
            role="radio"
            aria-checked={custom}
            className={`chip co-chip${custom ? ' is-on' : ''}`}
            onClick={() => onMemo({ mode: custom ? null : CUSTOM_MEMO, text: memo.text })}
          >
            직접 입력
          </button>
        </div>
        {custom && (
          <input
            className="input"
            value={memo.text}
            onChange={(e) => onMemo({ mode: CUSTOM_MEMO, text: e.target.value })}
            maxLength={memoMax}
            placeholder="예) 공동현관 비밀번호는 전화로 알려드릴게요"
            aria-label="배송 요청사항 직접 입력"
          />
        )}
      </div>
    </section>
  );
}

function DiscountSection({ coupons, quote, onOpenCoupons, points, onPoints, pointsError }) {
  const usableCount = coupons.filter((c) => c.usable).length;
  const bestDiscount = coupons.find((c) => c.isBest)?.discount ?? 0;
  return (
    <section className="card checkout-card" aria-labelledby="co-discount">
      <h2 id="co-discount" className="checkout-card__title">
        할인
      </h2>
      <button type="button" className="co-row" onClick={onOpenCoupons} disabled={coupons.length === 0}>
        <span className="co-row__label">쿠폰</span>
        <span className={`co-row__value${quote.coupon ? ' is-applied' : ''}`}>
          {quote.coupon
            ? `-${formatWon(quote.couponDiscount)} · ${quote.coupon.name}`
            : usableCount > 0
              ? `사용 가능 ${usableCount}장 · 최대 ${formatWon(bestDiscount)} 할인`
              : coupons.length > 0
                ? `보유 ${coupons.length}장 · 이 주문엔 못 써요`
                : '보유한 쿠폰이 없어요'}
        </span>
        {coupons.length > 0 && <Icon name="chevron" size={14} className="co-row__chevron" />}
      </button>

      <div className="co-points">
        <div className="co-points__head">
          <span className="co-row__label">적립금</span>
          <span className="co-points__balance">보유 {formatWon(quote.pointBalance)}</span>
        </div>
        <div className="co-points__input">
          <input
            className="input"
            inputMode="numeric"
            value={points}
            onChange={(e) => onPoints(e.target.value.replace(/\D/g, '').slice(0, 9))}
            placeholder="0"
            aria-label="사용할 적립금"
            aria-invalid={Boolean(pointsError)}
            disabled={quote.pointBalance === 0}
          />
          <span className="co-points__unit" aria-hidden="true">
            원
          </span>
          <button
            type="button"
            className="btn btn--plain btn--sm"
            onClick={() => onPoints(String(Number(points) === quote.maxPoints ? 0 : quote.maxPoints))}
            disabled={quote.maxPoints === 0}
          >
            {Number(points) === quote.maxPoints && quote.maxPoints > 0 ? '사용 취소' : '전액 사용'}
          </button>
        </div>
        {pointsError && (
          <p className="field__error" role="alert">
            {pointsError}
          </p>
        )}
      </div>
    </section>
  );
}

function PaymentMethods({ methods, selectedId, onSelect, onAdd, total }) {
  if (total === 0) {
    return (
      <section className="card checkout-card" aria-labelledby="co-pay">
        <h2 id="co-pay" className="checkout-card__title">
          결제 수단
        </h2>
        <p className="text-sm muted">쿠폰 · 적립금으로 전액 결제돼요. 결제 수단이 필요 없어요.</p>
      </section>
    );
  }
  return (
    <section className="card checkout-card" aria-labelledby="co-pay">
      <h2 id="co-pay" className="checkout-card__title">
        결제 수단
      </h2>
      {methods.length > 0 && (
        <ul className="co-methods" role="radiogroup" aria-label="결제 수단">
          {methods.map((m) => (
            <li key={m.id}>
              <label className={`co-method${selectedId === m.id ? ' is-selected' : ''}`}>
                <input type="radio" name="payment-method" checked={selectedId === m.id} onChange={() => onSelect(m.id)} />
                <ProviderMark provider={m.provider} />
                <span className="co-method__name">{methodTitle(m)}</span>
                {m.isDefault && <span className="badge badge--muted">기본</span>}
              </label>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="co-add" onClick={onAdd}>
        <Icon name="plus" size={15} /> 결제 수단 추가
      </button>
    </section>
  );
}

function PriceSummary({ quote }) {
  return (
    <section className="card checkout-card" aria-labelledby="co-sum">
      <h2 id="co-sum" className="checkout-card__title">
        결제 금액
      </h2>
      <dl className="co-sum">
        <div>
          <dt>상품 금액</dt>
          <dd>{formatWon(quote.itemsAmount)}</dd>
        </div>
        <div>
          <dt>배송비</dt>
          <dd>{quote.shippingFee === 0 ? `무료 (${formatWon(quote.freeShippingMin)} 이상)` : formatWon(quote.shippingFee)}</dd>
        </div>
        {quote.couponDiscount > 0 && (
          <div className="is-discount">
            <dt>쿠폰 할인</dt>
            <dd>-{formatWon(quote.couponDiscount)}</dd>
          </div>
        )}
        {quote.pointsUsed > 0 && (
          <div className="is-discount">
            <dt>적립금 사용</dt>
            <dd>-{formatWon(quote.pointsUsed)}</dd>
          </div>
        )}
        <div className="co-sum__total">
          <dt>최종 결제 금액</dt>
          <dd>{formatWon(quote.total)}</dd>
        </div>
      </dl>
      {quote.earnPoints > 0 && (
        <p className="co-earn">
          <Icon name="coin" size={14} /> 결제하면 {formatWon(quote.earnPoints)} 적립돼요 (결제 금액의{' '}
          {Math.round(quote.earnRate * 100)}%)
        </p>
      )}
    </section>
  );
}

function CheckoutForm({ orderId, data }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const quoteMutation = useQuote(orderId);
  const pay = usePay(orderId);

  const [quote, setQuote] = useState(data.quote);
  const [couponId, setCouponId] = useState(null);
  const [points, setPoints] = useState('');
  const [pointsError, setPointsError] = useState(null);
  const [shipping, setShipping] = useState(data.shipping);
  const presetMemo = data.rules.memoPresets.includes(data.shipping.memo) ? data.shipping.memo : null;
  const [memo, setMemo] = useState({
    mode: presetMemo ?? (data.shipping.memo ? CUSTOM_MEMO : null),
    text: presetMemo ? '' : (data.shipping.memo ?? ''),
  });
  const defaultMethod = data.paymentMethods.find((m) => m.isDefault) ?? data.paymentMethods[0];
  const [methodId, setMethodId] = useState(defaultMethod?.id ?? null);
  const [agreed, setAgreed] = useState(false);
  const [sheet, setSheet] = useState(null); // 'shipping' | 'coupon' | 'method'

  // 쿠폰 · 적립금이 바뀌면 서버에 다시 계산을 맡긴다 (적립금 입력은 잠깐 멈춘 뒤)
  const latest = useRef(0);
  useEffect(() => {
    const ticket = ++latest.current;
    const timer = setTimeout(() => {
      quoteMutation.mutate(
        { couponId, pointsToUse: Number(points || 0) },
        {
          onSuccess: (q) => {
            if (ticket !== latest.current) return;
            setQuote(q);
            setPointsError(null);
          },
          onError: (err) => {
            if (ticket !== latest.current) return;
            if (err.code?.startsWith('POINTS')) return setPointsError(err.message);
            if (err.code === 'COUPON_NOT_USABLE') setCouponId(null);
            toast.show(err.message);
          },
        },
      );
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [couponId, points]);

  const memoText = memo.mode === CUSTOM_MEMO ? memo.text.trim() : (memo.mode ?? '');
  const settled = !quoteMutation.isPending && !pointsError;
  const needsMethod = quote.total > 0;
  const blocker = !isShippingComplete(shipping)
    ? '받을 주소를 입력해 주세요'
    : needsMethod && !methodId
      ? '결제 수단을 골라 주세요'
      : !agreed
        ? '결제 동의에 체크해 주세요'
        : null;
  const canPay = !blocker && settled && !pay.isPending;

  const submit = () => {
    if (!canPay) return;
    pay.mutate(
      {
        couponId,
        pointsToUse: quote.pointsUsed,
        paymentMethodId: needsMethod ? methodId : null,
        shipping: { ...shipping, memo: memoText },
        agreed,
        expectedTotal: quote.total, // 화면에서 본 금액 — 서버 계산과 다르면 결제되지 않는다
      },
      {
        onSuccess: () => navigate(`/checkout/${orderId}/complete`, { replace: true }),
        onError: (err) => {
          if (err.code === 'ORDER_ALREADY_PAID') return navigate(`/checkout/${orderId}/complete`, { replace: true });
          if (err.code === 'PRICE_CHANGED') {
            // 쿠폰 만료 · 적립금 소멸 등으로 금액이 바뀌었다 → 새 금액을 보여주고 다시 누르게 한다
            quoteMutation.mutate(
              { couponId, pointsToUse: Number(points || 0) },
              { onSuccess: setQuote, onError: () => setCouponId(null) },
            );
          }
          toast.show(err.message ?? '결제를 완료하지 못했어요. 다시 시도해 주세요.');
        },
      },
    );
  };

  return (
    <>
      <OrderItems items={data.order.items} />
      <ShippingSection
        shipping={shipping}
        addresses={data.addresses}
        onEdit={() => setSheet('shipping')}
        memo={memo}
        onMemo={setMemo}
        presets={data.rules.memoPresets}
        memoMax={data.rules.memoMax}
      />
      <DiscountSection
        coupons={data.coupons}
        quote={quote}
        onOpenCoupons={() => setSheet('coupon')}
        points={points}
        onPoints={setPoints}
        pointsError={pointsError}
      />
      <PaymentMethods
        methods={data.paymentMethods}
        selectedId={methodId}
        onSelect={setMethodId}
        onAdd={() => setSheet('method')}
        total={quote.total}
      />
      <PriceSummary quote={quote} />

      <label className="co-agree">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
        <span>
          주문 내용을 확인했으며 결제에 동의합니다 <b>(필수)</b>
        </span>
      </label>
      {/* TODO(결제 파트): 실제 PG 연동 전까지는 목업 결제다 */}
      <p className="co-note">시연용 결제예요. 실제로 돈이 나가지 않아요.</p>

      <div className="action-bar checkout-bar">
        <button
          type="button"
          className="btn btn--primary"
          onClick={submit}
          disabled={!canPay}
          aria-describedby={blocker ? 'co-blocker' : undefined}
        >
          {pay.isPending ? '결제하는 중…' : `${formatWon(quote.total)} 결제하기`}
        </button>
      </div>
      {blocker && (
        <p id="co-blocker" className="co-blocker">
          {blocker}
        </p>
      )}

      {sheet === 'shipping' && (
        <AddressPickerSheet
          addresses={data.addresses}
          selectedId={shipping.addressId}
          current={shipping}
          onClose={() => setSheet(null)}
          onPick={(picked) => {
            setShipping(picked);
            // 저장된 배송지에 요청사항이 있으면 같이 가져온다
            if (picked.memo) {
              const preset = data.rules.memoPresets.includes(picked.memo);
              setMemo({ mode: preset ? picked.memo : CUSTOM_MEMO, text: preset ? '' : picked.memo });
            }
            setSheet(null);
          }}
        />
      )}
      {sheet === 'coupon' && (
        <CouponSheet
          open
          coupons={data.coupons}
          selectedId={couponId}
          itemsAmount={quote.itemsAmount}
          onClose={() => setSheet(null)}
          onApply={(id) => {
            setCouponId(id);
            setSheet(null);
          }}
        />
      )}
      <AddPaymentMethodSheet
        open={sheet === 'method'}
        onClose={() => setSheet(null)}
        connected={data.paymentMethods.filter((m) => m.provider !== 'card').map((m) => m.provider)}
        onAdded={(method) => {
          setMethodId(method.id);
          queryClient.invalidateQueries({ queryKey: checkoutKeys.checkout(orderId) });
        }}
      />
      <Toast state={toast} />
    </>
  );
}

export default function CheckoutPage() {
  const { orderId } = useParams();
  const query = useCheckout(orderId);
  return (
    <section className="page page--with-action-bar checkout">
      <PageHeader title="결제" />
      <QueryState query={query}>
        {(data) =>
          data.order.status === 'paid' ? (
            <Navigate to={`/checkout/${orderId}/complete`} replace />
          ) : (
            <CheckoutForm orderId={orderId} data={data} />
          )
        }
      </QueryState>
    </section>
  );
}
