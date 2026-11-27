// 결제 수단 추가 (Y-09a). 카드 번호 입력칸을 만들지 않는다 — 카드 정보는 PG 결제창에서만 받는다.
//   TODO(결제 파트): requestBillingKeyMock 을 실제 PG SDK 카드 등록창으로 교체
import { useState } from 'react';
import BottomSheet from '../../../components/common/BottomSheet.jsx';
import { requestBillingKeyMock } from '../pgMock.js';
import { useAddPaymentMethod } from '../queries.js';
import { ProviderMark } from './PaymentMethodCard.jsx';
import './AddPaymentMethodSheet.css';

const OPTIONS = [
  { provider: 'card', title: '카드 등록', desc: '결제창에서 카드 정보를 입력해요' },
  { provider: 'kakaopay', title: '카카오페이 연결', desc: '카카오페이 앱에서 인증해요' },
  { provider: 'tosspay', title: '토스페이 연결', desc: '토스 앱에서 인증해요' },
];

export default function AddPaymentMethodSheet({ open, onClose, onAdded, connected = [] }) {
  const add = useAddPaymentMethod();
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);

  const start = async (provider) => {
    setError(null);
    setBusy(provider);
    try {
      const { billingKey } = await requestBillingKeyMock(provider); // ← 여기서 PG 결제창이 열린다
      const method = await add.mutateAsync({ provider, billingKey });
      onAdded?.(method);
      onClose();
    } catch (e) {
      setError(e.message ?? '등록하지 못했어요. 다시 시도해 주세요.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <BottomSheet open={open} onClose={busy ? () => {} : onClose} title="결제 수단 추가">
      <div className="add-pm">
        <ul className="add-pm__list">
          {OPTIONS.map((o) => {
            const already = o.provider !== 'card' && connected.includes(o.provider);
            return (
              <li key={o.provider}>
                <button
                  type="button"
                  className="add-pm__option"
                  disabled={Boolean(busy) || already}
                  onClick={() => start(o.provider)}
                >
                  <ProviderMark provider={o.provider} />
                  <span className="add-pm__body">
                    <span className="add-pm__title">{o.title}</span>
                    <span className="add-pm__desc">{already ? '이미 연결돼 있어요' : busy === o.provider ? '결제창을 여는 중…' : o.desc}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {error && (
          <p className="field__error" role="alert">
            {error}
          </p>
        )}
        <p className="text-xs muted">
          카드 번호와 CVC는 결제대행사(PG) 화면에서만 입력해요. RE는 카드 번호를 저장하지 않고, 끝 4자리만 보여드려요.
        </p>
      </div>
    </BottomSheet>
  );
}
