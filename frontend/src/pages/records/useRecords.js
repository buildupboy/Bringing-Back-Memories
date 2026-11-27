// 내 기록 화면들의 react-query 훅
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  approveProof,
  cancelProofApproval,
  demoRedeliverProof,
  fetchIntake,
  fetchProject,
  fetchProjects,
  fetchProof,
  fetchReorderOptions,
  fetchRestoredPhotos,
  fetchShelf,
  fetchViewer,
  recordKeys,
  reorderBook,
  requestProofRevision,
} from '../../api/records.api.js';

export const useProjects = (scope = 'in_progress') =>
  useQuery({ queryKey: recordKeys.projects(scope), queryFn: () => fetchProjects(scope) });

export const useProject = (projectId) =>
  useQuery({ queryKey: recordKeys.project(projectId), queryFn: () => fetchProject(projectId), enabled: Boolean(projectId) });

export const useProof = (projectId) =>
  useQuery({ queryKey: recordKeys.proof(projectId), queryFn: () => fetchProof(projectId), retry: false });

export const useIntake = (projectId) =>
  useQuery({ queryKey: recordKeys.intake(projectId), queryFn: () => fetchIntake(projectId), retry: false });

export const useShelf = () => useQuery({ queryKey: recordKeys.shelf(), queryFn: fetchShelf });

export const useViewer = (projectId) =>
  useQuery({ queryKey: recordKeys.viewer(projectId), queryFn: () => fetchViewer(projectId) });

export const useRestoredPhotos = () =>
  useQuery({ queryKey: recordKeys.restoredPhotos(), queryFn: fetchRestoredPhotos });

export const useReorderOptions = (projectId) =>
  useQuery({ queryKey: recordKeys.reorder(projectId), queryFn: () => fetchReorderOptions(projectId) });

// 시안 상태가 바뀌면 목록 · 상세 · 할 일이 모두 바뀌므로 내 기록 전체를 다시 읽는다
function useProofMutation(projectId, fn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body) => fn(projectId, body),
    onSuccess: (proof) => {
      queryClient.setQueryData(recordKeys.proof(projectId), proof);
      queryClient.invalidateQueries({ queryKey: recordKeys.all });
    },
  });
}

export const useApproveProof = (projectId) => useProofMutation(projectId, approveProof);
export const useCancelApproval = (projectId) => useProofMutation(projectId, cancelProofApproval);
export const useRequestRevision = (projectId) => useProofMutation(projectId, requestProofRevision);
export const useDemoRedeliver = (projectId) => useProofMutation(projectId, demoRedeliverProof);

export function useReorder(projectId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body) => reorderBook(projectId, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: recordKeys.all }),
  });
}

// 할 일 → 이동할 화면
export function todoLink(todo) {
  if (todo.type === 'proof') return `/records/${todo.projectId}/proof`;
  // TODO(레시피 파트): 계량 확인 화면 경로가 정해지면 연결. 지금은 주문 추적으로 보낸다.
  return `/records/${todo.projectId}`;
}
