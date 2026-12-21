// 만들기(사진첩 · 레시피북 · 서간집 · 키링) 마지막 화면의 「장바구니 담기」.
//   결제하지 않은 책으로 장바구니에 담고 장바구니 화면으로 넘어간다. 여러 권을 모아 한 번에 결제할 수 있다.
//
//   const cart = useAddToCart();
//   <button disabled={cart.pending} onClick={() => cart.add({ productType: 'letterbook', title, deliveryType: 'print', quantity: 1 })}>장바구니 담기</button>
//
// 값은 useStartCheckout 의 start(product) 와 같다. 디지털로만 받는 책은 담을 수 없다 (바로 결제).
import { useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { addCartItem, cartKeys } from '../../api/cart.api.js';

export function useAddToCart() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const after = useRef(null); // add(product, { redirectTo, state }) — 담은 뒤 장바구니 대신 갈 곳
  const mutation = useMutation({
    mutationFn: addCartItem,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cartKeys.all });
      navigate(after.current?.redirectTo ?? '/cart', after.current?.state ? { state: after.current.state } : undefined);
    },
    onError: (err) => {
      if (err.status === 401) {
        navigate('/my/login', {
          state: { from: location.pathname + location.search, notice: '장바구니에 담으려면 먼저 로그인해 주세요.' },
        });
      }
    },
  });

  return {
    add: (product, options) => {
      if (mutation.isPending) return;
      after.current = options ?? null;
      mutation.mutate(product);
    },
    pending: mutation.isPending,
    error: mutation.error && mutation.error.status !== 401 ? (mutation.error.message ?? '장바구니에 담지 못했어요.') : null,
  };
}
