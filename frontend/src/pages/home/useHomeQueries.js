// 홈 파트 화면들이 쓰는 react-query hook 모음.
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  dismissRecommendation,
  fetchHome,
  fetchNotifications,
  fetchPrompt,
  fetchRecentSearches,
  fetchRecommendation,
  fetchSearch,
  fetchSeasonGuide,
  fetchShowcaseBook,
  fetchStories,
  fetchStory,
  fetchUnreadCount,
  homeKeys,
  markAllNotificationsRead,
  markNotificationRead,
  saveSeasonGuideProgress,
  setStoryLike,
} from '../../api/home.api.js';

export const useHome = (previewState) =>
  useQuery({ queryKey: homeKeys.home(previewState), queryFn: () => fetchHome(previewState) });

export const useStories = (category) =>
  useQuery({ queryKey: homeKeys.stories(category), queryFn: () => fetchStories(category), placeholderData: keepPreviousData });

export const useStory = (id) => useQuery({ queryKey: homeKeys.story(id), queryFn: () => fetchStory(id), enabled: !!id });

export const useShowcaseBook = (id) =>
  useQuery({ queryKey: homeKeys.showcaseBook(id), queryFn: () => fetchShowcaseBook(id), enabled: !!id });

export const usePrompt = (id) => useQuery({ queryKey: homeKeys.prompt(id), queryFn: () => fetchPrompt(id), enabled: !!id });

export const useRecommendation = (id) =>
  useQuery({ queryKey: homeKeys.recommendation(id), queryFn: () => fetchRecommendation(id), enabled: !!id });

export const useSeasonGuide = (id) =>
  useQuery({ queryKey: homeKeys.seasonGuide(id), queryFn: () => fetchSeasonGuide(id), enabled: !!id });

export const useNotifications = (type) =>
  useQuery({ queryKey: homeKeys.notifications(type), queryFn: () => fetchNotifications(type), placeholderData: keepPreviousData });

export const useUnreadCount = () => useQuery({ queryKey: homeKeys.unreadCount(), queryFn: fetchUnreadCount });

export const useSearch = (q, scope) =>
  useQuery({
    queryKey: homeKeys.search(q, scope),
    queryFn: () => fetchSearch(q, scope),
    enabled: q.trim().length >= 2,
    placeholderData: keepPreviousData,
  });

export const useRecentSearches = () => useQuery({ queryKey: homeKeys.recentSearches(), queryFn: fetchRecentSearches });

export function useStoryLike(id) {
  return useMutation({ mutationFn: (liked) => setStoryLike(id, liked) });
}

export function useDismissRecommendation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: dismissRecommendation,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [...homeKeys.all, 'main'] }),
  });
}

export function useSaveGuideProgress(id) {
  return useMutation({ mutationFn: (checked) => saveSeasonGuideProgress(id, checked) });
}

export function useReadNotification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [...homeKeys.all, 'notifications'] }),
  });
}

export function useReadAllNotifications() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [...homeKeys.all, 'notifications'] }),
  });
}
