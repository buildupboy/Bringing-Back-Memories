// N-09 다시 만들기 — ① 어떤 책을 다시 만들지 고르고 ② 추가 1권 / 실물로 바꾸기(차액만) / 개정판 ③ 책 설정(표지 · 디지털 · 선물 포장 · 수량).
//   여기서는 서버에 주문서만 만들고(/shelf/:id/reorder), 배송지 · 쿠폰 · 적립금 · 결제는 /checkout/:orderId 가 한다.
//   화면의 합계는 안내용이고, 결제 금액은 서버가 같은 가격표(product_options)로 다시 계산한다.
import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import Toggle from '../../components/common/Toggle.jsx';
import '../../components/common/ui.css';
import { formatWon } from '../../utils/format.js';
import { useProjects, useReorder, useReorderOptions, useShelf } from './useRecords.js';
import './ReorderPage.css';
import './ShelfPage.css'; // 책 표지 색(book__cover--tone-*)

const signed = (n) => (n > 0 ? `+${formatWon(n)}` : n < 0 ? `−${formatWon(-n)}` : '추가금 없음');

// 서버 shelf.service priceReorder 와 같은 식 (안내용)
function estimate(option, settings, { quantity, cover, addDigital, giftWrap }) {
  const coverDelta = settings.covers.find((c) => c.code === cover)?.priceDelta ?? 0;
  const unit = option.price + coverDelta + (addDigital && settings.digital ? settings.digital.priceDelta : 0);
  const gift = giftWrap && settings.giftWrap ? settings.giftWrap.priceDelta : 0;
  return Math.round(unit + unit * (quantity - 1) * (1 - settings.extraCopyRate) + gift);
}

function ReorderForm({ book, options, settings, initialType, projectId }) {
  const navigate = useNavigate();
  const reorder = useReorder(projectId);
  const [type, setType] = useState(options.some((o) => o.type === initialType) ? initialType : options[0].type);
  const [quantity, setQuantity] = useState(1);
  const [cover, setCover] = useState(settings.covers.find((c) => c.isDefault)?.code ?? settings.covers[0]?.code ?? null);
  const [addDigital, setAddDigital] = useState(false);
  const [giftWrap, setGiftWrap] = useState(false);
  const [error, setError] = useState(null);

  const option = options.find((o) => o.type === type);
  // 디지털본은 책마다 한 번 — 이미 있는 책(추가 1권 · 실물로 바꾸기)에는 다시 붙이지 않고, 새 책인 개정판에서만 고른다
  const canAddDigital = type === 'revision' && Boolean(settings.digital);
  const qty = type === 'extra_copy' ? quantity : 1;
  const total = estimate(option, settings, { quantity: qty, cover, addDigital: canAddDigital && addDigital, giftWrap });

  const submit = (e) => {
    e.preventDefault();
    setError(null);
    reorder.mutate(
      { type, quantity: qty, cover, addDigital: canAddDigital && addDigital, giftWrap },
      {
        onSuccess: (result) => navigate(`/checkout/${result.orderId}`),
        onError: (err) => setError(err.message),
      },
    );
  };

  return (
    <form className="reorder" onSubmit={submit}>
      <fieldset className="reorder-options">
        <legend className="section-title">어떻게 다시 만들까요?</legend>
        {options.map((o) => (
          <label key={o.type} className={`reorder-option${type === o.type ? ' is-selected' : ''}`}>
            <input type="radio" name="reorder-type" value={o.type} checked={type === o.type} onChange={() => setType(o.type)} />
            <span className="reorder-option__body">
              <span className="reorder-option__title">{o.label}</span>
              <span className="reorder-option__desc">{o.description}</span>
            </span>
            <span className="reorder-option__price">{formatWon(o.price)}</span>
          </label>
        ))}
      </fieldset>

      {type === 'revision' && (
        <p className="notice text-xs">개정판은 기존 사진을 다시 복원하지 않아 가격이 낮아요. 새로 올라온 사진을 더해 처음부터 다시 구성해요.</p>
      )}

      <section className="reorder-settings" aria-labelledby="reorder-settings-title">
        <h2 id="reorder-settings-title" className="section-title">
          책 설정
        </h2>

        {settings.covers.length > 0 && (
          <fieldset className="field reorder-settings__group">
            <legend className="field__label">표지</legend>
            <div className="chip-row">
              {settings.covers.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  aria-pressed={cover === c.code}
                  className={`chip${cover === c.code ? ' is-selected' : ''}`}
                  onClick={() => setCover(c.code)}
                >
                  {c.label} <span className="reorder-settings__delta">{signed(c.priceDelta)}</span>
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {canAddDigital && (
          <div className="reorder-settings__row">
            <span>
              <span className="text-strong">{settings.digital.label}</span>
              <br />
              <span className="text-xs muted">휴대폰으로 넘겨 보는 디지털본 · {signed(settings.digital.priceDelta)}</span>
            </span>
            <Toggle label={settings.digital.label} checked={addDigital} onChange={setAddDigital} />
          </div>
        )}

        {settings.giftWrap && (
          <div className="reorder-settings__row">
            <span>
              <span className="text-strong">{settings.giftWrap.label}</span>
              <br />
              <span className="text-xs muted">주문당 한 번 · {signed(settings.giftWrap.priceDelta)}</span>
            </span>
            <Toggle label={settings.giftWrap.label} checked={giftWrap} onChange={setGiftWrap} />
          </div>
        )}

        {type === 'extra_copy' && (
          <div className="field">
            <span className="field__label">수량</span>
            <div className="stepper">
              <button type="button" className="btn btn--plain btn--sm" onClick={() => setQuantity((q) => Math.max(1, q - 1))} aria-label="한 권 빼기">
                −
              </button>
              <span className="stepper__value" aria-live="polite">
                {quantity}권
              </span>
              <button
                type="button"
                className="btn btn--plain btn--sm"
                onClick={() => setQuantity((q) => Math.min(settings.maxQuantity, q + 1))}
                aria-label="한 권 더하기"
              >
                ＋
              </button>
            </div>
            <p className="field__hint">
              {settings.extraCopyRate > 0 && `둘째 권부터 ${Math.round(settings.extraCopyRate * 100)}% 할인 · `}추가로 만든 책은 결제 화면에서 다른
              주소로 선물처럼 보낼 수 있어요.
            </p>
          </div>
        )}
      </section>

      {error && (
        <p className="field__error" role="alert">
          {error}
        </p>
      )}

      <div className="reorder-total">
        <span>
          「{book.title}」 {option.label}
          {qty > 1 && ` · ${qty}권`}
        </span>
        <b>{formatWon(total)}</b>
      </div>
      <button type="submit" className="btn btn--primary btn--block" disabled={reorder.isPending}>
        {reorder.isPending ? '주문서 만드는 중…' : '결제하러 가기'}
      </button>
      <p className="field__hint">다음 화면에서 받을 주소 · 쿠폰 · 적립금을 고르고 결제해요. 결제가 끝나야 제작이 시작돼요.</p>
    </form>
  );
}

// ① 어떤 책을 다시 만들까요? — 완성된 책은 고를 수 있고, 만드는 중인 책은 완성되면 고를 수 있다고 알려준다
function BookPicker({ currentId }) {
  const navigate = useNavigate();
  const shelf = useShelf();
  const inProgress = useProjects('in_progress');
  const books = shelf.data?.books ?? [];
  const making = inProgress.data?.items ?? [];
  if (books.length === 0 && making.length === 0) return null;

  return (
    <fieldset className="reorder-books">
      <legend className="section-title">어떤 책을 다시 만들까요?</legend>
      <div className="reorder-books__list">
        {books.map((b) => (
          <button
            key={b.id}
            type="button"
            aria-pressed={b.id === currentId}
            className={`reorder-book${b.id === currentId ? ' is-selected' : ''}`}
            onClick={() => b.id !== currentId && navigate(`/records/${b.id}/reorder`, { replace: true })}
          >
            <span className={`reorder-book__cover book__cover--tone-${b.coverTone % 3}`} aria-hidden="true" />
            <span className="reorder-book__title">{b.title}</span>
            <span className="reorder-book__meta">
              {[b.productLabel, b.year, !b.hasPhysical && '디지털'].filter(Boolean).join(' · ')}
            </span>
          </button>
        ))}
        {making.map((p) => (
          <div key={p.id} className="reorder-book is-disabled" aria-disabled="true">
            <span className="reorder-book__cover reorder-book__cover--making" aria-hidden="true" />
            <span className="reorder-book__title">{p.title}</span>
            <span className="reorder-book__meta">{p.statusLabel} · 완성되면 다시 만들 수 있어요</span>
          </div>
        ))}
      </div>
    </fieldset>
  );
}

export default function ReorderPage() {
  const { projectId } = useParams();
  const [params] = useSearchParams();
  const query = useReorderOptions(projectId);

  return (
    <section className="page">
      <PageHeader title="다시 만들기" backTo="/records/shelf" />
      <BookPicker currentId={projectId} />
      <QueryState query={query}>
        {({ book, options, settings }) => (
          <ReorderForm
            key={projectId} // 다른 책을 고르면 선택값을 처음부터
            book={book}
            options={options}
            settings={settings}
            initialType={params.get('type')}
            projectId={projectId}
          />
        )}
      </QueryState>
    </section>
  );
}
