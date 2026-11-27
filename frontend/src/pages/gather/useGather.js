// 가족 공동 수집 화면들의 react-query 훅
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createInviteLink,
  fetchDuplicates,
  fetchGatherSummary,
  gatherKeys,
  revokeInviteLink,
  splitDuplicate,
} from '../../api/gather.api.js';
import { recordKeys } from '../../api/records.api.js';

export const useGatherSummary = (projectId) =>
  useQuery({ queryKey: gatherKeys.summary(projectId), queryFn: () => fetchGatherSummary(projectId) });

export const useDuplicates = (projectId) =>
  useQuery({ queryKey: gatherKeys.duplicates(projectId), queryFn: () => fetchDuplicates(projectId) });

function useInvalidateGather(projectId) {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: gatherKeys.summary(projectId) });
    queryClient.invalidateQueries({ queryKey: gatherKeys.duplicates(projectId) });
    queryClient.invalidateQueries({ queryKey: recordKeys.all });
  };
}

export function useCreateInvite(projectId) {
  const invalidate = useInvalidateGather(projectId);
  return useMutation({ mutationFn: (expireDays) => createInviteLink(projectId, expireDays), onSuccess: invalidate });
}

export function useRevokeInvite(projectId) {
  const invalidate = useInvalidateGather(projectId);
  return useMutation({ mutationFn: (token) => revokeInviteLink(projectId, token), onSuccess: invalidate });
}

export function useSplitDuplicate(projectId) {
  const invalidate = useInvalidateGather(projectId);
  return useMutation({ mutationFn: (groupId) => splitDuplicate(projectId, groupId), onSuccess: invalidate });
}

// 초대 링크 전체 주소 (/gather/join/:token)
export const inviteUrl = (path) => `${window.location.origin}${path}`;

// 카톡으로 보내기 — 휴대폰 공유창(Web Share)에서 카카오톡을 고르게 한다. 공유창이 없으면 링크 복사.
//   TODO: 카카오 JavaScript SDK(Kakao.Share) 앱 키가 생기면 바로 카카오톡 공유로 교체
export async function shareInvite({ url, title, ownerName }) {
  const text = `${ownerName}님이 「${title}」 사진을 모으고 있어요. 앱 설치 없이 이 링크에서 옛날 사진을 올려주세요.`;
  if (navigator.share) {
    try {
      await navigator.share({ title: `RE · ${title}`, text, url });
      return 'shared';
    } catch (e) {
      if (e?.name === 'AbortError') return 'cancelled';
    }
  }
  await navigator.clipboard.writeText(`${text}\n${url}`);
  return 'copied';
}
