// react-query 상태(불러오는 중 / 실패)를 같은 모양으로 보여준다.
//   <QueryState query={q}>{(data) => ...}</QueryState>
import { Link } from 'react-router-dom';

export default function QueryState({ query, children, loadingText = '불러오는 중…' }) {
  if (query.isPending) return <p className="page__desc" role="status">{loadingText}</p>;
  if (query.isError) {
    if (query.error?.status === 401) {
      return (
        <div className="notice" role="alert">
          <p>로그인하면 볼 수 있어요.</p>
          <Link to="/my/login" className="btn btn--primary btn--sm">
            로그인하기
          </Link>
        </div>
      );
    }
    return (
      <div className="notice notice--danger" role="alert">
        <p>{query.error?.message ?? '불러오지 못했어요.'}</p>
        <button type="button" className="btn btn--plain btn--sm" onClick={() => query.refetch()}>
          다시 시도
        </button>
      </div>
    );
  }
  return children(query.data);
}
