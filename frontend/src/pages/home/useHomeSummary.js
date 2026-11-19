import { useQuery } from '@tanstack/react-query';
import { fetchHomeSummary, homeKeys } from '../../api/home.api.js';

export function useHomeSummary() {
  return useQuery({
    queryKey: homeKeys.summary(),
    queryFn: fetchHomeSummary,
  });
}
