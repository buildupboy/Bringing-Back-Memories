// 통합 책에 담는 일이 끝났을 때 화면 위쪽에 잠깐 알리고, 곧 통합 책으로 돌아간다.
import { useEffect } from 'react';

export default function IntegratedReturnToast({ message, onDone, delay = 1400 }) {
  useEffect(() => {
    const timer = setTimeout(onDone, delay);
    return () => clearTimeout(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="integrated-book__return-toast" role="status" aria-live="polite">{message}</div>;
}
