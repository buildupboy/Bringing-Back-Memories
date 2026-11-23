// H-05 다른 가족이 만든 책 — 공개 페이지만 보여주고, 가격은 넣지 않는다.
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QueryState, SubHeader, Thumb, productLabel } from './components/HomeUI.jsx';
import { useShowcaseBook } from './useHomeQueries.js';
import './HomeSubPages.css';

export default function ShowcaseBookPage() {
  const { bookId } = useParams();
  const query = useShowcaseBook(bookId);
  const [page, setPage] = useState(0);
  const book = query.data;
  const spread = book?.previewPages[page];

  return (
    <section className="home-subpage">
      <SubHeader title={book ? productLabel(book.productType) : ''} />
      <QueryState query={query} label="책" />
      {book && (
        <div className="home-subpage__body">
          <div className="book-preview">
            <div className="book-preview__spread">
              <div className="book-preview__page">
                <Thumb tone="warm" className="book-preview__photo" />
                <strong>{spread.title}</strong>
                <small>{spread.meta}</small>
              </div>
              <div className="book-preview__page">
                {book.productType === 'recipe-book' && <span className="book-preview__label">재료</span>}
                <i style={{ width: '90%' }} />
                <i style={{ width: '70%' }} />
                <i style={{ width: '80%' }} />
                {book.productType === 'recipe-book' && <span className="book-preview__label">만드는 법</span>}
                <i style={{ width: '95%' }} />
                <i style={{ width: '60%' }} />
                <span className="book-preview__note">{spread.note}</span>
              </div>
            </div>
            <div className="book-preview__nav">
              <button type="button" disabled={page === 0} onClick={() => setPage((p) => p - 1)} aria-label="이전 페이지">
                ‹
              </button>
              <span>
                {spread.pages}쪽 / {book.pageCount}쪽
              </span>
              <button
                type="button"
                disabled={page === book.previewPages.length - 1}
                onClick={() => setPage((p) => p + 1)}
                aria-label="다음 페이지"
              >
                ›
              </button>
            </div>
          </div>

          <div className="story-detail__head">
            <h2>{book.title}</h2>
            <p>
              {book.familyLabel} · {book.itemLabel}
            </p>
          </div>

          <div className="home-chips">
            {book.specs.map((s) => (
              <span key={s} className="home-chip home-chip--muted">
                {s}
              </span>
            ))}
          </div>

          <section>
            <div className="home-section-title">
              <h2>이 책에 쓰인 자료</h2>
            </div>
            <ul className="book-materials">
              {book.materials.map((m) => (
                <li key={m.label} className="home-card">
                  <b>{m.value}</b>
                  <small>{m.label}</small>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {book && (
        <div className="home-footer">
          {/* 만들기 탭에서 같은 사양을 미리 고를 수 있게 showcase_book_id 를 넘긴다 */}
          <Link to={`/product/${book.productType}?from=${book.id}`} className="home-btn">
            이 구성으로 만들기
          </Link>
        </div>
      )}
    </section>
  );
}
