import { useEffect, useState } from 'react';

// 개발용 브라우저 저장소. 서버 저장 API가 준비되면 이 경계를 교체한다.
export function useLocalDraft(key, initial) {
  const [error, setError] = useState('');
  const [draft, setDraft] = useState(() => {
    try { const saved = localStorage.getItem(key); return saved ? JSON.parse(saved) : initial; }
    catch { return initial; }
  });
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(draft)); setError(''); }
    catch { setError('브라우저 저장 공간이 부족해 최근 변경사항을 저장하지 못했어요. 파일 크기를 줄여 다시 시도해 주세요.'); }
  }, [key, draft]);
  return [draft, setDraft, error];
}
export function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, type: file.type, data: reader.result });
    reader.onerror = () => reject(new Error('파일을 읽지 못했어요.'));
    reader.readAsDataURL(file);
  });
}

// 실제 주문 서비스가 제공되면 이 함수에서 확정된 제작 정보를 전달한다.
export function prepareOrder(productType, configuration) {
  return { productType, configuration, preparedAt: new Date().toISOString(), status: 'local-draft' };
}
