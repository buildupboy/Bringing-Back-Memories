// H-05 다른 가족이 만든 책 — 공개 페이지만 보여주고, 가격은 넣지 않는다.
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QueryState, SubHeader, Thumb, productLabel } from './components/HomeUI.jsx';
import { useShowcaseBook } from './useHomeQueries.js';
import { BOOK_PREVIEW_PAGES, SAMPLE_BOOKS } from './bookPreviewPages.js';
import './HomeSubPages.css';

// '표지' 같은 이름은 그대로, '1' · '2–3' 같은 쪽수에만 '쪽'을 붙인다
const pageText = (label) => (/\d/.test(label ?? '') ? `${label}쪽` : label ?? '');

export default function ShowcaseBookPage() {
  const { bookId } = useParams();
  // 예시 책(SAMPLE_BOOKS)이면 API 를 부르지 않는다
  const sample = SAMPLE_BOOKS[bookId];
  const query = useShowcaseBook(sample ? null : bookId);
  const [page, setPage] = useState(0);
  const book = sample ?? query.data;
  const isKeyring = book?.productType === 'nfc-keyring';

  // 앞 화면에서 스크롤한 위치가 남아 미리보기가 잘려 보이지 않게 맨 위에서 시작
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [bookId]);
  const previewPages = BOOK_PREVIEW_PAGES[book?.storyId] ?? book?.previewPages ?? [];
  // 미리보기 페이지가 없는 책도 화면이 깨지지 않게 빈 페이지를 하나 둔다
  const spread = previewPages[page] ?? { pages: '', title: book?.title, meta: '', note: '' };

  return (
    <section className="home-subpage">
      <SubHeader title={book ? productLabel(book.productType) : ''} />
      {!sample && <QueryState query={query} label="책" />}
      {book && (
        <div className="home-subpage__body">
          <div className="book-preview">
            {spread.imageUrl ? (
              <img
                className="book-preview__sheet"
                src={spread.imageUrl}
                alt={`${book.title} ${pageText(spread.pages)}`}
              />
            ) : (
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
            )}
            <div className="book-preview__nav">
              <button type="button" disabled={page === 0} onClick={() => setPage((p) => p - 1)} aria-label="이전 페이지">
                ‹
              </button>
              <span>
                {pageText(spread.pages)}
                {book.pageCount ? ` / ${book.pageCount}쪽` : ` · ${page + 1} / ${previewPages.length}`}
              </span>
              <button
                type="button"
                disabled={page >= previewPages.length - 1}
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
              <h2>{isKeyring ? '이 키링에 쓰인 자료' : '이 책에 쓰인 자료'}</h2>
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
