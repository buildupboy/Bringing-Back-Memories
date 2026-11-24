import { useCallback } from 'react';
import { useNavigate as useRouterNavigate } from 'react-router-dom';

// 사진첩 화면의 이동 함수. 뒤로 가기 버튼이 "정해 둔 이전 화면"으로 보낼 때는 기록을 쌓지 않고 현재 기록을 바꿔치기(replace)해서,
// 뒤로 가기를 눌러도 같은 화면을 오가며 갇히는 일이 없게 한다.
let replaceNext = false;

export function markBackNavigation() {
  replaceNext = true;
  setTimeout(() => { replaceNext = false; }, 0); // 이동이 일어나지 않았다면 표시를 거둔다.
}

export function useNavigate() {
  const navigate = useRouterNavigate();
  return useCallback((to, options) => {
    if (typeof to === 'number') return navigate(to);
    if (replaceNext) { replaceNext = false; return navigate(to, { ...options, replace: true }); }
    return navigate(to, options);
  }, [navigate]);
}
