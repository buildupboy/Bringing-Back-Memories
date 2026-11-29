// 가족 공동 수집 화면들의 react-query 훅
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchMe, myKeys } from '../../api/my.api.js';
import {
  createInviteLink,
  fetchDuplicates,
  fetchGatherSummary,
  gatherKeys,
  revokeInviteLink,
  splitDuplicate,
} from '../../api/gather.api.js';
import { recordKeys } from '../../api/records.api.js';
import { albumDraft } from '../album/albumDraft.js';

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

// ── 초대 링크 원문 기억하기 ──
// 실제 DB 프로젝트(사진첩)의 링크는 서버에 해시만 남아서, 원문은 만든 기기만 안다 (사진첩 화면과 같은 방식).
//   사진첩 화면에서 만든 링크(albumDraft)와 내 기록에서 만든 링크를 서로 같이 쓴다.
const STORE_KEY = (projectId) => `re-gather-invite:${projectId}`;
const sameTime = (a, b) => Boolean(a && b) && Math.abs(new Date(a).getTime() - new Date(b).getTime()) < 1000;

function rememberInvite(projectId, link) {
  if (!link?.token) return;
  try {
    localStorage.setItem(STORE_KEY(projectId), JSON.stringify({ path: link.path, expiresAt: link.expiresAt }));
  } catch {
    /* 저장 못 해도 이번 화면에서는 쓸 수 있다 */
  }
  const draft = albumDraft.snapshot();
  if (draft.serverProjectId === projectId) albumDraft.setInvite(link.token, link.expiresAt);
}

// 화면에 보여줄 링크. 서버가 원문을 모르면 이 기기에 기억해 둔 것을 찾는다. 없으면 path: null (새로 만들어야 함)
export function resolveInvite(summary) {
  const invite = summary?.invite;
  if (!invite || invite.path) return invite ?? null;
  const projectId = summary.project.id;
  const draft = albumDraft.snapshot();
  if (draft.serverProjectId === projectId && draft.inviteCode && sameTime(draft.inviteExpiresAt, invite.expiresAt)) {
    return { ...invite, path: `/join/${encodeURIComponent(draft.inviteCode)}` };
  }
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY(projectId)) ?? 'null');
    if (saved?.path && sameTime(saved.expiresAt, invite.expiresAt)) return { ...invite, path: saved.path };
  } catch {
    /* 없으면 새로 만든다 */
  }
  return invite; // path: null
}

export function useCreateInvite(projectId) {
  const invalidate = useInvalidateGather(projectId);
  return useMutation({
    mutationFn: (expireDays) => createInviteLink(projectId, expireDays),
    onSuccess: (link) => {
      rememberInvite(projectId, link);
      invalidate();
    },
  });
}

export function useRevokeInvite(projectId) {
  const invalidate = useInvalidateGather(projectId);
  return useMutation({ mutationFn: (token) => revokeInviteLink(projectId, token), onSuccess: invalidate });
}

export function useSplitDuplicate(projectId) {
  const invalidate = useInvalidateGather(projectId);
  return useMutation({ mutationFn: (groupId) => splitDuplicate(projectId, groupId), onSuccess: invalidate });
}

// 초대 링크 전체 주소 (실제 DB 프로젝트는 사진첩과 같은 /join/:token, 시연 데이터는 /gather/join/:token)
export const inviteUrl = (path) => `${window.location.origin}${path}`;

// 카톡으로 보내기 — 휴대폰 공유창(Web Share)에서 카카오톡을 고르게 한다. 공유창이 없으면 링크 복사.
//   TODO: 카카오 JavaScript SDK(Kakao.Share) 앱 키가 생기면 바로 카카오톡 공유로 교체
export async function shareLink({ url, title, text }) {
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return 'shared';
    } catch (e) {
      if (e?.name === 'AbortError') return 'cancelled';
    }
  }
  await navigator.clipboard.writeText(`${text}\n${url}`);
  return 'copied';
}

export function shareInvite({ url, title, ownerName }) {
  return shareLink({
    url,
    title: `RE · ${title}`,
    text: `${ownerName}님이 「${title}」 사진을 모으고 있어요. 앱 설치 없이 이 링크에서 옛날 사진을 올려주세요.`,
  });
}

// 링크 보내기 · 복사 — 링크가 없거나 이 기기가 주소를 모르면 새로 만들어서 보낸다
export function useGatherShare(projectId, notify) {
  const me = useQuery({ queryKey: myKeys.me(), queryFn: fetchMe });
  const createInvite = useCreateInvite(projectId);

  const ensureLink = async (summary) => {
    const link = resolveInvite(summary);
    return link?.path ? link : createInvite.mutateAsync(undefined);
  };

  const onShare = async (summary) => {
    try {
      const link = await ensureLink(summary);
      const result = await shareInvite({
        url: inviteUrl(link.path),
        title: summary.project.title,
        ownerName: me.data?.nickname ?? 'RE 회원',
      });
      if (result === 'copied') notify?.('링크와 안내 문구를 복사했어요. 카톡에 붙여넣어 주세요');
    } catch (e) {
      notify?.(e.message ?? '링크를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요');
    }
  };

  const onCopy = async (summary) => {
    try {
      const link = await ensureLink(summary);
      await navigator.clipboard.writeText(inviteUrl(link.path));
      notify?.('링크를 복사했어요');
    } catch (e) {
      notify?.(e.message ?? '링크를 복사하지 못했어요');
    }
  };

  return { onShare, onCopy, pending: createInvite.isPending };
}
