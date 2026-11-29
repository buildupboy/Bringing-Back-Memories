// MY 화면들의 react-query 훅
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addAddress,
  addAnniversary,
  addFamilyMember,
  cancelDataDeletion,
  completeProfile,
  deleteAddress,
  deleteAnniversary,
  deleteFamilyMember,
  fetchAddresses,
  fetchAnniversaries,
  fetchFamily,
  fetchMe,
  fetchNotifications,
  fetchStorage,
  myKeys,
  requestDataDeletion,
  requestDataExport,
  resetDemoData,
  setDefaultAddress,
  updateAddress,
  updateAnniversary,
  updateFamilyMember,
  updateMe,
  updateNotifications,
  updateStorage,
} from '../../api/my.api.js';

// 401(로그인 안 함)은 다시 시도해도 같다 → 재시도하지 않는다
export const useMe = () =>
  useQuery({ queryKey: myKeys.me(), queryFn: fetchMe, retry: (count, err) => err?.status !== 401 && count < 1 });
export const useFamily = () => useQuery({ queryKey: myKeys.family(), queryFn: fetchFamily });
export const useAnniversaries = () => useQuery({ queryKey: myKeys.anniversaries(), queryFn: fetchAnniversaries });
export const useStorage = () => useQuery({ queryKey: myKeys.storage(), queryFn: fetchStorage });
export const useNotifications = () => useQuery({ queryKey: myKeys.notifications(), queryFn: fetchNotifications });

function useInvalidating(mutationFn, keys) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => keys.forEach((queryKey) => queryClient.invalidateQueries({ queryKey })),
  });
}

// 가족이 바뀌면 기념일의 대상 인물 이름도 바뀐다
export const useAddFamily = () => useInvalidating(addFamilyMember, [myKeys.family(), myKeys.anniversaries()]);
export const useUpdateFamily = () =>
  useInvalidating(({ id, ...body }) => updateFamilyMember(id, body), [myKeys.family(), myKeys.anniversaries()]);
export const useDeleteFamily = () =>
  useInvalidating(({ id, tags }) => deleteFamilyMember(id, tags), [myKeys.family(), myKeys.anniversaries()]);

export const useAddAnniversary = () => useInvalidating(addAnniversary, [myKeys.anniversaries()]);
export const useUpdateAnniversary = () =>
  useInvalidating(({ id, ...body }) => updateAnniversary(id, body), [myKeys.anniversaries()]);
export const useDeleteAnniversary = () => useInvalidating(deleteAnniversary, [myKeys.anniversaries()]);

// 보관 설정은 응답을 바로 캐시에 넣어 토글이 즉시 반영되게 한다
export function useUpdateStorage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateStorage,
    onSuccess: (data) => queryClient.setQueryData(myKeys.storage(), data),
  });
}

export function useDeletionRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (cancel) => (cancel ? cancelDataDeletion() : requestDataDeletion()),
    onSuccess: (data) => queryClient.setQueryData(myKeys.storage(), data),
  });
}

export const useDataExport = () => useMutation({ mutationFn: requestDataExport });

export function useUpdateNotifications() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateNotifications,
    onSuccess: (data) => queryClient.setQueryData(myKeys.notifications(), data),
  });
}

export function useResetDemo() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: resetDemoData, onSuccess: () => queryClient.invalidateQueries() });
}

// 내 정보 — 응답(새 me)을 바로 캐시에 넣는다
function useMeMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (me) => queryClient.setQueryData(myKeys.me(), me),
  });
}
export const useUpdateMe = () => useMeMutation(updateMe);
export const useCompleteProfile = () => useMeMutation(completeProfile);

// 배송지 관리 — 목록이 바뀌면 열려 있는 결제 화면의 배송지 목록도 새로 받는다
export const useAddresses = () => useQuery({ queryKey: myKeys.addresses(), queryFn: fetchAddresses, retry: (count, err) => err?.status !== 401 && count < 1 });
const addressKeys = [myKeys.addresses(), ['checkout']];
export const useAddAddress = () => useInvalidating(addAddress, addressKeys);
export const useUpdateAddress = () => useInvalidating(({ id, ...body }) => updateAddress(id, body), addressKeys);
export const useSetDefaultAddress = () => useInvalidating(setDefaultAddress, addressKeys);
export const useDeleteAddress = () => useInvalidating(deleteAddress, addressKeys);
