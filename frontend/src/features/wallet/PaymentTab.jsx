// Y-09 결제 수단 — 기본 결제 수단을 맨 위에 크게. 결제 수단이 0개면 「결제 수단 추가」 단독 화면.
import { useState } from 'react';
import BottomSheet from '../../components/common/BottomSheet.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import Icon from '../../components/common/Icon.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import AddPaymentMethodSheet from './components/AddPaymentMethodSheet.jsx';
import AutoPayCard from './components/AutoPayCard.jsx';
import PaymentMethodCard, { methodTitle } from './components/PaymentMethodCard.jsx';
import {
  useAutoPay,
  useDeletePaymentMethod,
  usePaymentMethods,
  useSetDefaultPaymentMethod,
  useUpdateAutoPay,
} from './queries.js';
import './PaymentTab.css';

function EmptyPayment({ onAdd }) {
  return (
    <div className="pay-empty">
      <Icon name="card" size={36} strokeWidth={1.5} />
      <p className="pay-empty__title">등록된 결제 수단이 없어요</p>
      <p className="text-sm muted">결제 수단을 등록해 두면 기념일 선물 제안을 확인하고 바로 결제할 수 있어요.</p>
      <button type="button" className="btn btn--primary btn--block" onClick={onAdd}>
        ＋ 결제 수단 추가
      </button>
    </div>
  );
}

export default function PaymentTab({ toast }) {
  const methods = usePaymentMethods();
  const autoPay = useAutoPay();
  const updateAutoPay = useUpdateAutoPay();
  const setDefault = useSetDefaultPaymentMethod();
  const remove = useDeletePaymentMethod();
  const [addOpen, setAddOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  return (
    <div className="wallet-tab">
      <QueryState query={methods}>
        {({ items, autoPayEnabled }) => {
          if (items.length === 0) return <EmptyPayment onAdd={() => setAddOpen(true)} />;
          const [first, ...rest] = items;
          const featured = first.isDefault ? first : null;
          const others = featured ? rest : items;
          return (
            <>
              {featured && <PaymentMethodCard method={featured} featured autoPayEnabled={autoPayEnabled} onSelect={setSelected} />}
              {others.length > 0 && (
                <nav className="pm-list" aria-label="다른 결제 수단">
                  {others.map((m) => (
                    <PaymentMethodCard key={m.id} method={m} onSelect={setSelected} />
                  ))}
                </nav>
              )}
              <button type="button" className="pay-add" onClick={() => setAddOpen(true)}>
                ＋ 결제 수단 추가
              </button>
            </>
          );
        }}
      </QueryState>

      <QueryState query={autoPay} loadingText="">
        {(data) =>
          methods.data?.items.length ? (
            <AutoPayCard
              autoPay={data}
              saving={updateAutoPay.isPending}
              onError={(msg) => toast.show(msg)}
              onUpdate={(body, opts) => updateAutoPay.mutate(body, opts)}
            />
          ) : null
        }
      </QueryState>

      {/* TODO(결제 파트): Y-06 주문 내역 · 영수증 화면 */}
      <button type="button" className="row-link" onClick={() => toast.show('주문 내역 · 영수증은 준비 중이에요')}>
        <span className="row-link__body">
          <span className="row-link__title">주문 내역 · 영수증</span>
        </span>
        <Icon name="chevron" size={15} className="row-link__chevron" />
      </button>

      <AddPaymentMethodSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        connected={methods.data?.items.map((m) => m.provider) ?? []}
        onAdded={(m) => toast.show(`${methodTitle(m)}을(를) 등록했어요`)}
      />

      <BottomSheet open={Boolean(selected)} onClose={() => setSelected(null)} title={selected ? methodTitle(selected) : ''}>
        {selected && (
          <div className="pay-actions">
            {!selected.isDefault && (
              <button
                type="button"
                className="btn btn--primary btn--block"
                disabled={setDefault.isPending}
                onClick={() =>
                  setDefault.mutate(selected.id, {
                    onSuccess: () => {
                      toast.show('기본 결제 수단을 바꿨어요');
                      setSelected(null);
                    },
                    onError: (e) => toast.show(e.message),
                  })
                }
              >
                기본 결제 수단으로 쓰기
              </button>
            )}
            <button
              type="button"
              className="btn btn--danger btn--block"
              onClick={() => {
                setConfirmDelete(selected);
                setSelected(null);
              }}
            >
              삭제
            </button>
          </div>
        )}
      </BottomSheet>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title={confirmDelete ? `${methodTitle(confirmDelete)}을(를) 삭제할까요?` : ''}
        onClose={() => setConfirmDelete(null)}
        actions={[
          { label: '그대로 둘게요', tone: 'plain', onClick: () => setConfirmDelete(null) },
          {
            label: '삭제',
            tone: 'danger-fill',
            disabled: remove.isPending,
            onClick: () =>
              remove.mutate(confirmDelete.id, {
                onSuccess: () => {
                  toast.show('결제 수단을 삭제했어요');
                  setConfirmDelete(null);
                },
                onError: (e) => toast.show(e.message),
              }),
          },
        ]}
      >
        {confirmDelete?.isDefault
          ? '기본 결제 수단이에요. 삭제하면 다음 수단이 기본이 되고, 남은 수단이 없으면 기념일 자동 결제가 꺼져요.'
          : '삭제하면 결제사에 등록된 정보도 해지돼요.'}
      </ConfirmDialog>
    </div>
  );
}
