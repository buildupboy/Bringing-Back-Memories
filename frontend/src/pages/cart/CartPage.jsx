// 장바구니 — 시안을 확정한 책만 주문할 수 있다. 권수·표지·선물 포장은 여기서, 결제수단·쿠폰·배송지는 주문서에서.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStartCheckout } from '../../features/checkout/useStartCheckout.js'; // 내 기록 · 결제 파트: 주문하기 → 결제 화면
import CartOptionSheet from './CartOptionSheet.jsx';
import { CartCheck, CartCover, CartIcon, productLabel, won } from './CartUI.jsx';
import { useCart, useRemoveCartItems, useSelectCartItems, useUpdateCartItem } from './useCartQueries.js';
import './CartPage.css';

export default function CartPage() {
  const navigate = useNavigate();
  const checkout = useStartCheckout();
  const cartQuery = useCart();
  const update = useUpdateCartItem();
  const remove = useRemoveCartItems();
  const select = useSelectCartItems();
  const [editingId, setEditingId] = useState(null);
  const [notice, setNotice] = useState('');

  const cart = cartQuery.data;
  const items = cart?.items ?? [];
  const orderable = items.filter((i) => i.orderable);
  const selected = orderable.filter((i) => i.isSelected);
  const editing = items.find((i) => i.id === editingId);

  const goBack = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/', { replace: true }));

  return (
    <div className="cart">
      <header className="cart__header">
        <button type="button" className="cart__icon-btn" aria-label="뒤로 가기" onClick={goBack}>
          <CartIcon name="back" />
        </button>
        <h1 className="cart__title">장바구니{items.length > 0 && ` ${items.length}`}</h1>
        {items.length > 0 ? (
          <button type="button" className="cart__header-action" disabled={!selected.length} onClick={() => remove.mutate(selected.map((i) => i.id))}>
            선택 삭제
          </button>
        ) : (
          <span />
        )}
      </header>

      {cartQuery.isPending && <p className="cart__state">장바구니 불러오는 중…</p>}
      {cartQuery.isError && cartQuery.error?.status === 401 && (
        <div className="cart__state">
          <p>로그인하면 장바구니를 볼 수 있어요.</p>
          <Link to="/my/login">로그인하기 ›</Link>
        </div>
      )}
      {cartQuery.isError && cartQuery.error?.status !== 401 && (
        <div className="cart__state">
          <p>장바구니를 불러오지 못했어요.</p>
          <button type="button" onClick={() => cartQuery.refetch()}>
            다시 시도
          </button>
        </div>
      )}

      {cart && items.length === 0 && <EmptyCart suggestions={cart.suggestions} />}

      {cart && items.length > 0 && (
        <>
          <div className="cart__body">
            <div className="cart__select-all">
              <CartCheck
                label="주문 가능한 책 전체 선택"
                checked={orderable.length > 0 && selected.length === orderable.length}
                disabled={!orderable.length}
                onChange={(checked) => select.mutate({ ids: orderable.map((i) => i.id), selected: checked })}
              />
              <span>
                전체 선택 {selected.length}/{orderable.length}
              </span>
              <span className="cart__select-all-right">주문 가능 {orderable.length}개</span>
            </div>

            <p className="cart__eta">
              <CartIcon name="truck" size={16} />
              <span>
                오늘 주문하면 <strong>{cart.delivery.etaLabel} 도착 예정</strong> · 제작 {cart.delivery.productionDays}일
              </span>
            </p>

            <ul className="cart__list">
              {items.map((item) => (
                <CartItem
                  key={item.id}
                  item={item}
                  onSelect={(checked) => select.mutate({ ids: [item.id], selected: checked })}
                  onQuantity={(quantity) => update.mutate({ id: item.id, patch: { quantity } })}
                  onRemove={() => remove.mutate([item.id])}
                  onEdit={() => setEditingId(item.id)}
                />
              ))}
            </ul>
          </div>

          <div className="cart__bar">
            <div className="cart__bar-info">
              <span>
                선택 {cart.summary.selectedCount}개 · {cart.summary.selectedQuantity}권 · 배송비{' '}
                {cart.summary.shipping ? won(cart.summary.shipping) : '무료'}
              </span>
              <span>쿠폰은 주문서에서</span>
            </div>
            {notice && <p className="cart__notice">{notice}</p>}
            {checkout.error && (
              <p className="cart__notice" role="alert">
                {checkout.error}
              </p>
            )}
            <button
              type="button"
              className="cart__order"
              disabled={!cart.summary.selectedCount || checkout.pending}
              // 고른 책으로 주문서를 만들고 결제 화면(/checkout/:orderId)으로 넘어간다. 금액은 서버가 다시 계산한다.
              onClick={checkout.startFromCart}
            >
              {checkout.pending ? (
                '결제 화면을 여는 중…'
              ) : cart.summary.selectedCount ? (
                <>
                  {cart.summary.selectedCount}개 주문하기 <small>{won(cart.summary.total)}</small>
                </>
              ) : (
                '주문할 책을 골라 주세요'
              )}
            </button>
          </div>
        </>
      )}

      {editing && (
        <CartOptionSheet
          key={editing.id}
          item={editing}
          saving={update.isPending}
          onClose={() => setEditingId(null)}
          onSave={(patch) => update.mutate({ id: editing.id, patch }, { onSuccess: () => setEditingId(null) })}
        />
      )}
    </div>
  );
}

function CartItem({ item, onSelect, onQuantity, onRemove, onEdit }) {
  return (
    <li className={`cart-item${item.orderable ? '' : ' is-locked'}`}>
      <div className="cart-item__top">
        <CartCheck label={`${item.title} 선택`} checked={item.isSelected} disabled={!item.orderable} onChange={onSelect} />
        <CartCover title={item.title} productType={item.productType} />
        <div className="cart-item__info">
          <div className="cart-item__chips">
            <span className="cart-chip">{productLabel(item.productType)}</span>
            <span className={`cart-chip ${item.orderable ? 'cart-chip--ok' : 'cart-chip--wait'}`}>{item.statusLabel}</span>
          </div>
          <h2 className="cart-item__title">{item.title}</h2>
          {item.spec && <p>{item.spec}</p>}
          {item.extra && <p>{item.extra}</p>}
        </div>
        <button type="button" className="cart-item__remove" aria-label={`${item.title} 빼기`} onClick={onRemove}>
          <CartIcon name="close" size={18} />
        </button>
      </div>

      {item.orderable ? (
        <div className="cart-item__bottom">
          <div className="cart-stepper">
            <button type="button" aria-label="한 권 빼기" disabled={item.quantity <= 1} onClick={() => onQuantity(item.quantity - 1)}>
              −
            </button>
            <span aria-label={`${item.quantity}권`}>{item.quantity}</span>
            <button type="button" aria-label="한 권 더하기" disabled={item.quantity >= 10} onClick={() => onQuantity(item.quantity + 1)}>
              +
            </button>
          </div>
          <button type="button" className="cart-item__edit" onClick={onEdit}>
            옵션 변경
          </button>
          <div className="cart-item__price">
            <strong>{won(item.lineTotal)}</strong>
            {item.discountLabel && <small>{item.discountLabel}</small>}
          </div>
        </div>
      ) : (
        <div className="cart-item__bottom">
          <p className="cart-item__hint">시안을 확정하면 주문할 수 있어요</p>
          <Link to={item.actionTo} className="cart-item__action">
            {item.actionLabel} ›
          </Link>
        </div>
      )}
    </li>
  );
}

function EmptyCart({ suggestions }) {
  return (
    <div className="cart-empty">
      <span className="cart-empty__icon">
        <CartIcon name="doc" size={28} />
      </span>
      <h2 className="cart-empty__title">아직 담긴 책이 없어요</h2>
      <p className="cart-empty__desc">
        시안을 확정한 책이 여기 담겨요.
        <br />
        만들고 있는 책부터 마무리해 볼까요?
      </p>

      {suggestions.length > 0 && (
        <section className="cart-empty__section">
          <div className="cart-empty__head">
            <h3>담을 수 있는 책</h3>
            <Link to="/records">내 기록 ›</Link>
          </div>
          <ul className="cart-empty__list">
            {suggestions.map((s) => (
              <li key={s.projectId}>
                <Link to={s.actionTo} className="cart-empty__row">
                  <CartCover title={s.title} productType={s.productType} small />
                  <span className="cart-empty__text">
                    <strong>{s.title}</strong>
                    <small>{s.sub}</small>
                  </span>
                  <span className={`cart-empty__action${s.actionLabel === '시안 확인' ? ' is-primary' : ''}`}>{s.actionLabel} ›</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ＋만들기 시트는 AppLayout(공용)이 갖고 있어서, 지금은 하단 탭의 ＋만들기를 쓰도록 안내만 한다 */}
      <p className="cart-empty__create">새 기록은 아래 ＋만들기에서 시작할 수 있어요</p>
    </div>
  );
}
