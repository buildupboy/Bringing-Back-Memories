// 예시 수직 슬라이스(프론트 쪽): HomePage → useHomeSummary(react-query) → api/home.api.js → client
import { Link } from 'react-router-dom';
import { useHomeSummary } from './useHomeSummary.js';
import './HomePage.css';

const won = new Intl.NumberFormat('ko-KR');

export default function HomePage() {
  const { data, isPending, isError, error, refetch } = useHomeSummary();

  return (
    <section className="page">
      <p className="home__brand">RE</p>

      {isPending && <p className="page__desc">불러오는 중…</p>}

      {isError && (
        <div className="home__error">
          <p>홈 정보를 불러오지 못했어요. ({error.code})</p>
          <button type="button" onClick={() => refetch()}>
            다시 시도
          </button>
        </div>
      )}

      {data && (
        <>
          <h1 className="page__title">{data.headline}</h1>
          <ul className="home__products">
            {data.products.map((p) => (
              <li key={p.type}>
                <Link to={`/product/${p.type}`} className="home__card">
                  <strong className="home__card-name">{p.name}</strong>
                  <span className="home__card-desc">{p.description}</span>
                  <span className="home__card-price">{won.format(p.startPrice)}원부터</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
