// Y-07 1:1 문의하기 — 유형 · 관련 주문 · 제목 · 내용
//   영수증 · 주문 추적에서 들어오면(?orderId= / ?projectId=) 그 주문을 미리 골라 둔다.
import { useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader.jsx';
import '../../components/common/ui.css';
import { useOrders } from '../../features/checkout/queries.js';
import { returnTo } from '../../utils/returnTo.js';
import { useMe } from './useMy.js';
import { useCreateInquiry } from './useSupport.js';
import './SupportPage.css';

// 서버 constants/support.js 와 키를 맞춘다
const TYPES = [
  ['order', '주문 · 배송'],
  ['proof', '시안 · 수정'],
  ['original', '원본 · 복원'],
  ['payment', '결제 · 환불'],
  ['account', '계정 · 회원'],
  ['etc', '기타'],
];
const TITLE_MAX = 40;
const CONTENT_MIN = 10;
const CONTENT_MAX = 1000;

export default function InquiryPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const back = returnTo(location, '/my/support');
  const [params] = useSearchParams();
  const me = useMe();
  const orders = useOrders();
  const create = useCreateInquiry();

  const fromProject = params.get('projectId');
  const presetOrder =
    params.get('orderId') ?? orders.data?.find((o) => fromProject && o.projectId === fromProject)?.id ?? '';
  const [form, setForm] = useState({ type: params.get('orderId') || fromProject ? 'order' : '', orderId: null, title: '', content: '' });
  const orderId = form.orderId ?? presetOrder;
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const contentLength = form.content.trim().length;
  const canSubmit = form.type && form.title.trim() && contentLength >= CONTENT_MIN && !create.isPending;

  const submit = (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    create.mutate(
      {
        type: form.type,
        title: form.title.trim(),
        content: form.content.trim(),
        orderId: orderId || undefined,
        projectId: !orderId && fromProject ? fromProject : undefined,
      },
      {
        onSuccess: (inquiry) =>
          navigate(`/my/support/inquiries/${inquiry.id}`, { replace: true, state: back !== '/my/support' ? { from: back } : undefined }),
      },
    );
  };

  return (
    <section className="page">
      <PageHeader title="1:1 문의하기" backTo={back} />
      <form className="inquiry-form" onSubmit={submit} noValidate>
        <fieldset className="field">
          <legend className="field__label">어떤 문의인가요?</legend>
          <div className="chip-row">
            {TYPES.map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={form.type === key}
                className={`chip${form.type === key ? ' is-selected' : ''}`}
                onClick={() => setForm((f) => ({ ...f, type: key }))}
              >
                {label}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="field">
          <span className="field__label">관련 주문 (선택)</span>
          <select className="input" value={orderId} onChange={(e) => setForm((f) => ({ ...f, orderId: e.target.value }))}>
            <option value="">주문과 관계없는 문의예요</option>
            {(orders.data ?? []).map((o) => (
              <option key={o.id} value={o.id}>
                {o.orderNo} · {o.title}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span className="field__label">제목</span>
          <input
            className="input"
            value={form.title}
            onChange={set('title')}
            maxLength={TITLE_MAX}
            placeholder="예) 시안 3쪽 사진을 바꾸고 싶어요"
            required
          />
        </label>

        <label className="field">
          <span className="field__label">내용</span>
          <textarea
            className="textarea"
            rows={7}
            value={form.content}
            onChange={set('content')}
            maxLength={CONTENT_MAX}
            placeholder="어떤 점이 궁금하거나 불편하셨는지 자세히 적어 주세요"
            required
          />
          <span className="field__hint">
            {contentLength < CONTENT_MIN ? `${CONTENT_MIN}자 이상 적어 주세요 · ` : ''}
            {contentLength}/{CONTENT_MAX}
          </span>
        </label>

        <p className="text-sm muted">
          답변은 영업일 기준 24시간 안에 드려요. 답변이 오면 {me.data?.email ? `${me.data.email}로 ` : ''}알려드리고, MY › 고객센터 ›
          내 문의에서도 볼 수 있어요.
        </p>

        {create.error && (
          <p className="field__error" role="alert">
            {create.error.message}
          </p>
        )}

        <button type="submit" className="btn btn--primary btn--block" disabled={!canSubmit}>
          {create.isPending ? '보내는 중…' : '문의 남기기'}
        </button>
      </form>
    </section>
  );
}
