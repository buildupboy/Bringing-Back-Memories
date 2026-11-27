// 지갑 react-query 훅. 쓰기 요청 뒤에는 서버가 돌려준 값으로 캐시를 바꾸거나 다시 불러온다.
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addPaymentMethod,
  deletePaymentMethod,
  fetchAutoPay,
  fetchCoupons,
  fetchPaymentMethods,
  fetchPointHistory,
  fetchPoints,
  registerCoupon,
  setDefaultPaymentMethod,
  updateAutoPay,
  updatePointSettings,
  WALLET_SOURCE,
} from './api.js';

export const walletKeys = {
  all: ['wallet', WALLET_SOURCE],
  paymentMethods: () => [...walletKeys.all, 'payment-methods'],
  autoPay: () => [...walletKeys.all, 'auto-pay'],
  coupons: (status) => [...walletKeys.all, 'coupons', status],
  points: () => [...walletKeys.all, 'points'],
  pointHistory: () => [...walletKeys.all, 'points', 'history'],
};

export const usePaymentMethods = () => useQuery({ queryKey: walletKeys.paymentMethods(), queryFn: fetchPaymentMethods });
export const useAutoPay = () => useQuery({ queryKey: walletKeys.autoPay(), queryFn: fetchAutoPay });
export const useCoupons = (status) => useQuery({ queryKey: walletKeys.coupons(status), queryFn: () => fetchCoupons(status) });
export const usePoints = () => useQuery({ queryKey: walletKeys.points(), queryFn: fetchPoints });

export const usePointHistory = () =>
  useInfiniteQuery({
    queryKey: walletKeys.pointHistory(),
    queryFn: ({ pageParam }) => fetchPointHistory(pageParam),
    initialPageParam: null,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

// 결제 수단이 바뀌면 자동 결제 설정(기본 수단 · 켜짐)도 바뀔 수 있다
function useInvalidatePayment() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: walletKeys.paymentMethods() });
    queryClient.invalidateQueries({ queryKey: walletKeys.autoPay() });
  };
}

export function useAddPaymentMethod() {
  const invalidate = useInvalidatePayment();
  return useMutation({ mutationFn: addPaymentMethod, onSuccess: invalidate });
}

export function useSetDefaultPaymentMethod() {
  const invalidate = useInvalidatePayment();
  return useMutation({ mutationFn: setDefaultPaymentMethod, onSuccess: invalidate });
}

export function useDeletePaymentMethod() {
  const invalidate = useInvalidatePayment();
  return useMutation({ mutationFn: deletePaymentMethod, onSuccess: invalidate });
}

export function useUpdateAutoPay() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateAutoPay,
    onSuccess: (data) => {
      queryClient.setQueryData(walletKeys.autoPay(), data);
      queryClient.invalidateQueries({ queryKey: walletKeys.paymentMethods() });
    },
  });
}

export function useRegisterCoupon() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: registerCoupon,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [...walletKeys.all, 'coupons'] }),
  });
}

export function useUpdatePointSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updatePointSettings,
    onSuccess: (data) => queryClient.setQueryData(walletKeys.points(), data),
  });
}
