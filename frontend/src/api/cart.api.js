import { client } from './client.js';

// react-query 키는 도메인별로 여기서 관리한다. 컴포넌트에서 문자열 배열을 직접 쓰지 마라.
export const cartKeys = {
  all: ['cart'],
  cart: () => [...cartKeys.all, 'main'],
  options: (productType) => [...cartKeys.all, 'options', productType],
  recipeEstimate: (spec) => [...cartKeys.all, 'recipe-estimate', spec],
};

// GET /api/v1/cart — 줄 + 프로젝트 상태 + 줄 금액·합계·배송비 (get_cart)
export function fetchCart() {
  return client.get('/cart');
}

// GET /api/v1/cart/options?productType= — 옵션 변경 시트 (product_options)
export function fetchCartOptions(productType) {
  return client.get('/cart/options', { params: { productType } });
}

export function fetchRecipeBookEstimate(body) {
  return client.post('/cart/recipe-estimate', body);
}

// POST /api/v1/cart/items — 담기 → { id, projectId }
//   { projectId }  또는 만들기 화면에서 { productType, title, deliveryType, quantity, cover?, giftWrap? } (POST /orders 와 같은 값)
export function addCartItem(body) {
  return client.post('/cart/items', body);
}

// PATCH /api/v1/cart/items/:id — 권수 · 표지 · 디지털본 · 선물 포장 · 선택
export function updateCartItem(id, patch) {
  return client.patch(`/cart/items/${id}`, patch);
}

// DELETE /api/v1/cart/items/:id — 여러 줄은 한 줄씩 지운다
export function removeCartItems(ids) {
  return Promise.all(ids.map((id) => client.delete(`/cart/items/${id}`)));
}

// 전체 선택 / 해제 — PATCH /api/v1/cart/items/:id { isSelected } 를 줄마다 보낸다
export function setCartSelection(ids, selected) {
  return Promise.all(ids.map((id) => client.patch(`/cart/items/${id}`, { isSelected: selected })));
}
