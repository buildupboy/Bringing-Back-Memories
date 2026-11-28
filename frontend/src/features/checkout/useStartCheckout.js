// 만들기(사진첩 · 레시피북 · 서간집 · 키링) 마지막 화면에서 결제 화면으로 넘어가는 훅.
//
//   const checkout = useStartCheckout();
//   <button disabled={checkout.pending} onClick={() => checkout.start({ productType: 'letterbook', title, deliveryType: 'print', quantity: 1 })}>
//     결제하기
//   </button>
//   {checkout.error && <p role="alert">{checkout.error}</p>}
//
// 로그인이 안 돼 있으면 로그인 화면으로 보내고, 로그인 뒤 지금 화면으로 돌아온다.
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { createCartOrder, createOrder } from './api.js';

// 화면 이름표 → 주문 받는 방식 (서간집 · 레시피북 화면의 선택지 문구)
export function deliveryTypeOf(label = '') {
  const hasPrint = /실물|인쇄|print/i.test(label);
  const hasDigital = /디지털|digital/i.test(label);
  if (hasPrint && hasDigital) return 'print_digital';
  if (hasDigital) return 'digital';
  return 'print';
}

export function useStartCheckout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);

  // product 를 주면 만들기 주문, 없으면 장바구니 주문 (startFromCart)
  const run = async (makeOrder) => {
    if (pending) return;
    setError(null);
    setPending(true);
    try {
      const { orderId } = await makeOrder();
      navigate(`/checkout/${orderId}`);
    } catch (err) {
      if (err.status === 401) {
        navigate('/my/login', {
          state: { from: location.pathname + location.search, notice: '결제하려면 먼저 로그인해 주세요.' },
        });
        return;
      }
      setError(err.message ?? '주문서를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    } finally {
      setPending(false);
    }
  };

  const start = (product) => run(() => createOrder(product));
  const startFromCart = () => run(createCartOrder);

  return { start, startFromCart, pending, error };
}
