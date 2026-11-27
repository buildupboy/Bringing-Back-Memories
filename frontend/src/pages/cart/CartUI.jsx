// 장바구니 화면들이 같이 쓰는 작은 조각 (아이콘 · 체크박스 · 표지 · 금액)
import { findProduct } from '../../constants/products.js';

const PATHS = {
  back: 'm15 4-8 8 8 8',
  close: 'M6 6l12 12M18 6 6 18',
  check: 'm5 12 5 5 9-10',
  truck: 'M3 7h11v9H3zm11 3h4l3 3v3h-7M7 18.5a1.8 1.8 0 1 0 0-.01M17 18.5a1.8 1.8 0 1 0 0-.01',
  doc: 'M6 3h9l4 4v14H6zm3 8h6m-6 4h6',
};

export function CartIcon({ name, size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

export function CartCheck({ checked, disabled, onChange, label }) {
  return (
    <label className={`cart-check${disabled ? ' is-disabled' : ''}`}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} aria-label={label} />
      <span className="cart-check__box" aria-hidden="true">
        <CartIcon name="check" size={14} />
      </span>
    </label>
  );
}

export function CartCover({ title, productType, small }) {
  return <span className={`cart-cover cart-cover--${productType}${small ? ' cart-cover--sm' : ''}`}>{title}</span>;
}

export const won = (n) => `${n.toLocaleString('ko-KR')}원`;
export const productLabel = (type) => findProduct(type)?.name ?? type;
