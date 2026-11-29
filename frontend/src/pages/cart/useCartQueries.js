import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addCartItem,
  cartKeys,
  fetchCart,
  fetchCartOptions,
  removeCartItems,
  setCartSelection,
  updateCartItem,
} from '../../api/cart.api.js';

export const useCart = () => useQuery({ queryKey: cartKeys.cart(), queryFn: fetchCart });

export const useCartOptions = (productType) =>
  useQuery({ queryKey: cartKeys.options(productType), queryFn: () => fetchCartOptions(productType), enabled: !!productType });

// 바꾼 직후 get_cart 로 다시 불러온다 (금액은 서버 계산이 기준)
function useCartMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: cartKeys.all }),
  });
}

export const useAddCartItem = () => useCartMutation((body) => addCartItem(body));
export const useUpdateCartItem = () => useCartMutation(({ id, patch }) => updateCartItem(id, patch));
export const useRemoveCartItems = () => useCartMutation((ids) => removeCartItems(ids));
export const useSelectCartItems = () => useCartMutation(({ ids, selected }) => setCartSelection(ids, selected));
