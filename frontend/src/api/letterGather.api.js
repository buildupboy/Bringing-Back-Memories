import { client } from './client.js';

export const createLetterGatherInvite = (bookTitle, bookId, collectionType = 'letter') => client.post('/letter-gather', { bookTitle, bookId, collectionType });
export const fetchLetterGatherInbox = bookId => client.get('/letter-gather/inbox', { params: { bookId } });
export const revokeLetterGatherInvite = token => client.delete(`/letter-gather/${encodeURIComponent(token)}`);
export const deleteLetterSubmission = (id, bookId) => client.delete(`/letter-gather/inbox/${encodeURIComponent(id)}`, { params: { bookId } });
export const fetchLetterInvite = token => client.get(`/letter-invites/${encodeURIComponent(token)}`);
export const submitLetterText = (token, submission) => client.post(`/letter-invites/${encodeURIComponent(token)}/submissions`, submission);
export const submitLetterImage = (token, file, submission) => client.post(`/letter-invites/${encodeURIComponent(token)}/image`, file, {
  headers: {
    'Content-Type': 'application/octet-stream',
    'X-Letter-Image-Type': file.type || 'image/jpeg',
    'X-Letter-Content-Type': submission.contentType || 'letter',
    'X-Letter-Submission': btoa(unescape(encodeURIComponent(JSON.stringify(submission)))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', ''),
  },
  timeout: 120000,
});
