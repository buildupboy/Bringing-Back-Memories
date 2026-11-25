import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchMemoryBackup, memoryBackupKeys, saveMemoryBackup } from '../../api/memoryBackup.api.js';

export default function ServerBackup({ type, draft, onRestore }) {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState('');
  const save = useMutation({ mutationFn: () => saveMemoryBackup(type, draft, setMessage) });
  const load = useMutation({ mutationFn: () => fetchMemoryBackup(type) });
  async function backup() {
    if (!window.confirm('이 계정에 저장된 같은 상품의 서버 초안을 현재 내용으로 바꿀까요?')) return;
    setMessage('');
    try { await save.mutateAsync(); await queryClient.invalidateQueries({ queryKey: memoryBackupKeys.draft(type) }); setMessage('서버에 초안을 저장했어요.'); }
    catch (error) { setMessage(error.message || '초안을 저장하지 못했어요.'); }
  }
  async function restore() {
    if (!window.confirm('서버 초안을 불러오면 이 기기에서 편집 중인 내용이 바뀝니다. 계속할까요?')) return;
    setMessage('');
    try {
      const result = await load.mutateAsync();
      if (result?.version !== 1 || result.type !== type || !result.draft || typeof result.draft !== 'object') throw new Error('서버 초안 형식이 올바르지 않아요.');
      await onRestore(result.draft);
      setMessage('서버 초안을 불러왔어요.');
    } catch (error) { setMessage(error.message || '초안을 불러오지 못했어요.'); }
  }
  const busy = save.isPending || load.isPending;
  return <section className="memory__card"><p>계정에 초안을 직접 저장하거나 불러올 수 있어요. 자동 동기화는 지원하지 않아요.</p><div className="memory__row"><button type="button" className="memory__secondary" disabled={busy} onClick={backup}>서버에 저장</button><button type="button" className="memory__secondary" disabled={busy} onClick={restore}>서버에서 불러오기</button></div>{message && <p role="status">{message}</p>}</section>;
}
