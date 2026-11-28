// 내 기록 화면들의 react-query 훅
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  approveProof,
  cancelProofApproval,
  createVaultInvite,
  demoAdvanceProject,
  demoRedeliverProof,
  fetchIntake,
  fetchProject,
  fetchProjects,
  fetchProof,
  fetchReorderOptions,
  fetchRestoredPhotos,
  fetchShelf,
  fetchVault,
  fetchVoices,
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

// [시연 전용] 운영자 대신 제작 단계 하나 진행
export function useDemoAdvance(projectId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => demoAdvanceProject(projectId),
    onSuccess: (project) => {
      queryClient.setQueryData(recordKeys.project(projectId), project);
      queryClient.invalidateQueries({ queryKey: recordKeys.all });
    },
  });
}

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
  // 계량 확인은 레시피 파트 R-05 결과 화면의 계량 시트 — ?measure=1 이면 확인할 계량을 바로 연다
  if (todo.type === 'recipe_measure') return `/recipe/result?measure=1&projectId=${todo.projectId}`;
  return `/records/${todo.projectId}`;
}

// N-06 가족 공동 보관함
export const useVault = () => useQuery({ queryKey: recordKeys.vault(), queryFn: fetchVault });

export function useCreateVaultInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createVaultInvite,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: recordKeys.vault() }),
  });
}

// N-06 목소리 모음 (재생 주소가 1시간짜리라 오래 두지 않는다)
export const useVoices = () => useQuery({ queryKey: recordKeys.voices(), queryFn: fetchVoices, staleTime: 10 * 60 * 1000 });
