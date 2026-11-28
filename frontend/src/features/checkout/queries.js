// 결제 화면 react-query 훅
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { recordKeys } from '../../api/records.api.js';
import { walletKeys } from '../wallet/queries.js';
import { fetchCheckout, fetchOrder, fetchOrders, payOrder, quoteOrder } from './api.js';

export const checkoutKeys = {
  checkout: (orderId) => ['checkout', orderId],
  order: (orderId) => ['order', orderId],
  orders: () => ['orders'],
};

// 4xx(만료 · 없는 주문 · 로그인 필요)는 다시 시도해도 같다
const noRetryOn4xx = (count, err) => !(err?.status >= 400 && err?.status < 500) && count < 1;

export const useCheckout = (orderId) =>
  useQuery({
    queryKey: checkoutKeys.checkout(orderId),
    queryFn: () => fetchCheckout(orderId),
    retry: noRetryOn4xx,
    refetchOnWindowFocus: false, // 고르던 쿠폰 · 적립금이 바뀌지 않게
  });

export const useOrder = (orderId) =>
  useQuery({ queryKey: checkoutKeys.order(orderId), queryFn: () => fetchOrder(orderId), retry: noRetryOn4xx });

export const useOrders = () => useQuery({ queryKey: checkoutKeys.orders(), queryFn: fetchOrders, retry: noRetryOn4xx });

export const useQuote = (orderId) => useMutation({ mutationFn: (body) => quoteOrder(orderId, body) });

export function usePay(orderId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body) => payOrder(orderId, body),
    onSuccess: () => {
      // 쿠폰 사용 · 적립금 차감/적립 · 새 프로젝트가 생겼다
      queryClient.invalidateQueries({ queryKey: walletKeys.all });
      queryClient.invalidateQueries({ queryKey: recordKeys.all });
      queryClient.invalidateQueries({ queryKey: checkoutKeys.checkout(orderId) });
      queryClient.invalidateQueries({ queryKey: checkoutKeys.orders() });
    },
  });
}
