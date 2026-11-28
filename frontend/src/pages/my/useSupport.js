// 고객센터 · 1:1 문의 (Y-07) react-query 훅
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { client } from '../../api/client.js';

export const supportKeys = {
  inquiries: () => ['my', 'inquiries'],
  inquiry: (id) => ['my', 'inquiries', id],
};

// → [{ id, type, typeLabel, title, content, status, statusLabel, order, project, answer, answeredAt, createdAt }]
const fetchInquiries = () => client.get('/my/inquiries');
const fetchInquiry = (id) => client.get(`/my/inquiries/${id}`);
// { type, title, content, orderId?, projectId? }
const postInquiry = (body) => client.post('/my/inquiries', body);
const demoAnswer = (id) => client.post(`/my/inquiries/${id}/_demo/answer`);

const noRetryOn4xx = (count, err) => !(err?.status >= 400 && err?.status < 500) && count < 1;

export const useInquiries = () => useQuery({ queryKey: supportKeys.inquiries(), queryFn: fetchInquiries, retry: noRetryOn4xx });

export const useInquiry = (id) =>
  useQuery({ queryKey: supportKeys.inquiry(id), queryFn: () => fetchInquiry(id), retry: noRetryOn4xx, enabled: Boolean(id) });

function useSaveInquiry(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (inquiry) => {
      queryClient.setQueryData(supportKeys.inquiry(inquiry.id), inquiry);
      queryClient.invalidateQueries({ queryKey: supportKeys.inquiries() });
    },
  });
}

export const useCreateInquiry = () => useSaveInquiry(postInquiry);
export const useDemoAnswer = () => useSaveInquiry(demoAnswer);
