// N-09 다시 만들기 — 추가 1권 / 실물로 바꾸기(차액만) / 개정판. 고르면 결제 화면에서 주소 입력 → 결제.
//   여기서는 서버에 주문서만 만들고(/shelf/:id/reorder), 배송지 · 쿠폰 · 적립금 · 결제는 /checkout/:orderId 가 한다.
import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import '../../components/common/ui.css';
import { formatWon } from '../../utils/format.js';
import { useReorder, useReorderOptions } from './useRecords.js';
import './ReorderPage.css';

function ReorderForm({ book, options, initialType, projectId }) {
  const navigate = useNavigate();
  const reorder = useReorder(projectId);
  const [type, setType] = useState(options.some((o) => o.type === initialType) ? initialType : options[0].type);
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState(null);

  const option = options.find((o) => o.type === type);
  // 화면 안내용 합계. 실제 결제 금액은 결제 화면에서 서버가 다시 계산한다.
  const total = option.price * (type === 'extra_copy' ? quantity : 1);

  const submit = (e) => {
    e.preventDefault();
    setError(null);
    reorder.mutate(
      { type, quantity },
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
            <button type="button" className="btn btn--plain btn--sm" onClick={() => setQuantity((q) => Math.min(10, q + 1))} aria-label="한 권 더하기">
              ＋
            </button>
          </div>
          <p className="field__hint">추가 1권은 결제 화면에서 다른 주소로 선물처럼 보낼 수 있어요.</p>
        </div>
      )}

      {type === 'revision' && (
        <p className="notice text-xs">개정판은 기존 사진을 다시 복원하지 않아 가격이 낮아요. 새로 올라온 사진을 더해 처음부터 다시 구성해요.</p>
      )}

      {error && (
        <p className="field__error" role="alert">
          {error}
        </p>
      )}

      <div className="reorder-total">
        <span>
          「{book.title}」 {option.label}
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

export default function ReorderPage() {
  const { projectId } = useParams();
  const [params] = useSearchParams();
  const query = useReorderOptions(projectId);

  return (
    <section className="page">
      <PageHeader title="다시 만들기" backTo="/records/shelf" />
      <QueryState query={query}>
        {({ book, options }) => (
          <ReorderForm book={book} options={options} initialType={params.get('type')} projectId={projectId} />
        )}
      </QueryState>
    </section>
  );
}
