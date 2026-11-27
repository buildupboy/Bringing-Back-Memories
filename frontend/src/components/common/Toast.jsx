// 아래에서 잠깐 떴다 사라지는 알림.
//   const toast = useToast();  toast.show('링크를 복사했어요');  …  <Toast state={toast} />
import { useCallback, useEffect, useRef, useState } from 'react';
import './ui.css';

export function useToast(duration = 2400) {
  const [message, setMessage] = useState(null);
  const timer = useRef(null);
  const show = useCallback(
    (text) => {
      clearTimeout(timer.current);
      setMessage(text);
      timer.current = setTimeout(() => setMessage(null), duration);
    },
    [duration],
  );
  useEffect(() => () => clearTimeout(timer.current), []);
  return { message, show };
}

export default function Toast({ state }) {
  if (!state.message) return null;
  return (
    <div className="toast" role="status" aria-live="polite">
      {state.message}
    </div>
  );
}
