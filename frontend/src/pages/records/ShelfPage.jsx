// N-06 내 기록 · 책장 — 완성된 기록을 보관하고 다시 주문하는 자리 (재구매가 일어나는 곳)
import { useMutation } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { fetchPublishedBooks } from '../../api/memoryPublication.api.js';
import Icon from '../../components/common/Icon.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import { formatWon } from '../../utils/format.js';
import { useShelf } from './useRecords.js';
import './ShelfPage.css';

function BookCover({ book }) {
  return (
    <Link to={`/records/${book.id}/viewer`} className="book">
      <span className={`book__cover book__cover--tone-${book.coverTone % 3}`}>
        <span className="book__title">{book.title}</span>
        {!book.hasPhysical && <span className="book__tag">디지털</span>}
      </span>
      <span className="book__meta">
        {book.year} · {book.pageCount}쪽
      </span>
    </Link>
  );
}

function RowLink({ to, icon, title, desc }) {
  return (
    <Link to={to} className="row-link">
      <Icon name={icon} className="row-link__icon" />
      <span className="row-link__body">
        <span className="row-link__title">{title}</span>
        <span className="row-link__desc">{desc}</span>
      </span>
      <Icon name="chevron" size={16} className="row-link__chevron" />
    </Link>
  );
}

// 서간집 파트에서 발행한 디지털 서간집 (Supabase) — 발행할 때 쓴 계정으로 로그인해야 보인다
function PublishedLetterBooks() {
  const books = useMutation({ mutationFn: fetchPublishedBooks });
  return (
    <section className="card shelf-letters">
      <h2 className="card__title">발행한 서간집</h2>
      <p className="card__desc">발행할 때 사용한 계정으로 로그인하면 볼 수 있어요.</p>
      {books.isSuccess ? (
        books.data?.length ? (
          <ul className="shelf-letters__list">
            {books.data.map((item) => (
              <li key={item.token}>
                <Link to={`/digital-book/${item.token}`} className="shelf-letters__link">
                  {new Date(item.created_at).toLocaleString('ko-KR')} 발행본 열기 ›
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted text-sm">아직 발행한 서간집이 없어요.</p>
        )
      ) : (
        <button type="button" className="btn btn--outline btn--sm" disabled={books.isPending} onClick={() => books.mutate()}>
          {books.isPending ? '서간집을 불러오는 중이에요…' : '발행한 서간집 불러오기'}
        </button>
      )}
      {books.isError && (
        <p className="field__error" role="alert">
          발행한 서간집을 불러오지 못했어요. 로그인과 서버 연결을 확인해 주세요. <Link to="/my/login">로그인하기</Link>
        </p>
      )}
    </section>
  );
}

export default function ShelfPage() {
  const query = useShelf();

  return (
    <>
      <ShelfBooks query={query} />
      <PublishedLetterBooks />
    </>
  );
}

function ShelfBooks({ query }) {
  return (
    <QueryState query={query}>
      {(shelf) => {
        if (shelf.books.length === 0) {
          return (
            <div className="card shelf-empty">
              <p className="text-strong">아직 완성된 기록이 없어요</p>
              <p className="muted text-sm">제작이 끝나면 이곳 책장에 꽂혀요.</p>
            </div>
          );
        }
        return (
          <>
            {/* 디지털만 구매한 고객에게는 「실물로 바꾸기 (차액만)」를 위에 띄운다 */}
            {shelf.toPhysical && (
              <Link to={`/records/${shelf.toPhysical.projectId}/reorder?type=to_physical`} className="row-link card--alert">
                <Icon name="box" className="row-link__icon" />
                <span className="row-link__body">
                  <span className="row-link__title">「{shelf.toPhysical.title}」 실물로 받아보세요</span>
                  <span className="row-link__desc">디지털로 받은 책 · 차액 {formatWon(shelf.toPhysical.price)}만</span>
                </span>
                <Icon name="chevron" size={16} className="row-link__chevron" />
              </Link>
            )}

            <section>
              <h2 className="section-title section-title--serif">내 책장</h2>
              <div className="shelf-grid">
                {shelf.books.map((book) => (
                  <BookCover key={book.id} book={book} />
                ))}
              </div>
            </section>

            <div className="row-stack">
              <RowLink
                to="/records/shelf/photos"
                icon="camera"
                title="복원 사진 모음"
                desc={`${shelf.restoredPhotos.count}장 · 연도별 보기 · 고화질 내려받기`}
              />
              {shelf.voices.count > 0 && (
                <RowLink
                  to={`/records/${shelf.voices.projectId}/viewer`}
                  icon="mic"
                  title="목소리 모음"
                  desc={`목소리 ${shelf.voices.count}개 · 총 ${shelf.voices.totalMinutes}분`}
                />
              )}
              {shelf.vault && (
                <RowLink
                  to={`/records/${shelf.vault.projectId}/viewer`}
                  icon="people"
                  title="가족 공동 보관함"
                  desc={`${shelf.vault.members.join(' · ')} ${shelf.vault.sharedCount}명과 공유 중 · 사진 추가 받기`}
                />
              )}
            </div>

            {shelf.reorder && (
              <section className="card card--soft">
                <h2 className="card__title">다시 만들기</h2>
                <p className="card__desc">이미 만든 책은 편집 없이 바로 주문할 수 있어요</p>
                <div className="btn-row shelf-reorder">
                  <Link to={`/records/${shelf.reorder.projectId}/reorder?type=extra_copy`} className="btn btn--primary">
                    추가 1권 {formatWon(shelf.reorder.extraCopyPrice)}
                  </Link>
                  <Link to={`/records/${shelf.reorder.projectId}/reorder`} className="btn btn--outline">
                    다른 방법 보기
                  </Link>
                </div>
              </section>
            )}
          </>
        );
      }}
    </QueryState>
  );
}
