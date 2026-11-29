// MY › 배송지 관리 — 우리 집 · 부모님 댁처럼 자주 보내는 곳을 저장해 두고 결제 화면에서 고른다.
//   (굿즈픽 M-08 배송지 관리와 같은 역할. 결제 화면의 배송지 선택 시트도 같은 목록을 쓴다)
import { useState } from 'react';
import BottomSheet from '../../components/common/BottomSheet.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import Icon from '../../components/common/Icon.jsx';
import { useLocation } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import Toast, { useToast } from '../../components/common/Toast.jsx';
import '../../components/common/ui.css';
import AddressForm from '../../features/address/AddressForm.jsx';
import { AddressSummary } from '../../features/address/AddressPickerSheet.jsx';
import '../../features/address/address.css';
import { useAddAddress, useAddresses, useDeleteAddress, useSetDefaultAddress, useUpdateAddress } from './useMy.js';
import './AddressesPage.css';

const LIMIT = 10;

export default function AddressesPage() {
  const from = useLocation().state?.from; // 사진첩 신청 · 결제 화면에서 왔으면 거기로 돌아간다
  const backTo = typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/my';
  const query = useAddresses();
  const add = useAddAddress();
  const update = useUpdateAddress();
  const setDefault = useSetDefaultAddress();
  const remove = useDeleteAddress();
  const toast = useToast();
  const [editing, setEditing] = useState(null); // 'new' | address
  const [target, setTarget] = useState(null); // 지울 배송지

  const save = (form, makeDefault) => {
    const done = (msg) => () => {
      setEditing(null);
      toast.show(msg);
    };
    if (editing === 'new') {
      add.mutate({ ...form, isDefault: makeDefault }, { onSuccess: done('배송지를 저장했어요') });
    } else {
      update.mutate(
        { id: editing.id, ...form },
        {
          onSuccess: () => {
            if (makeDefault && !editing.isDefault) setDefault.mutate(editing.id);
            done('배송지를 고쳤어요')();
          },
        },
      );
    }
  };

  const mutation = editing === 'new' ? add : update;

  return (
    <section className="page">
      <PageHeader title="배송지 관리" backTo={backTo} />
      <p className="page__desc">자주 보내는 곳을 저장해 두면 결제할 때 바로 고를 수 있어요.</p>
      <QueryState query={query}>
        {(addresses) => (
          <>
            {addresses.length === 0 ? (
              <div className="card addr-empty">
                <p className="text-sm muted">아직 저장한 배송지가 없어요.</p>
                <p className="text-xs muted">처음 결제할 때 입력한 주소도 자동으로 여기에 저장돼요.</p>
              </div>
            ) : (
              <ul className="addr-list">
                {addresses.map((a) => (
                  <li key={a.id} className="card addr-card">
                    <AddressSummary address={a} />
                    {a.memo && <p className="addr-card__memo">요청사항 · {a.memo}</p>}
                    <div className="addr-card__actions">
                      {!a.isDefault && (
                        <button
                          type="button"
                          className="btn btn--plain btn--sm"
                          disabled={setDefault.isPending}
                          onClick={() => setDefault.mutate(a.id, { onSuccess: () => toast.show('기본 배송지로 정했어요') })}
                        >
                          기본으로
                        </button>
                      )}
                      <button type="button" className="btn btn--plain btn--sm" onClick={() => setEditing(a)}>
                        수정
                      </button>
                      <button type="button" className="btn btn--plain btn--sm" onClick={() => setTarget(a)}>
                        삭제
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              className="btn btn--outline btn--block"
              onClick={() => setEditing('new')}
              disabled={addresses.length >= LIMIT}
            >
              <Icon name="plus" size={16} /> 배송지 추가
            </button>
            {addresses.length >= LIMIT && <p className="field__hint">배송지는 {LIMIT}개까지 저장할 수 있어요.</p>}
          </>
        )}
      </QueryState>

      <BottomSheet open={Boolean(editing)} onClose={() => setEditing(null)} title={editing === 'new' ? '배송지 추가' : '배송지 수정'}>
        {editing && (
          <AddressForm
            key={editing === 'new' ? 'new' : editing.id}
            initial={editing === 'new' ? {} : editing}
            submitLabel="저장"
            pending={mutation.isPending}
            error={mutation.error?.message}
            option={
              editing !== 'new' && editing.isDefault
                ? null
                : { label: '기본 배송지로 정하기', defaultChecked: (query.data ?? []).length === 0 }
            }
            onSubmit={save}
          />
        )}
      </BottomSheet>

      <ConfirmDialog
        open={Boolean(target)}
        title="이 배송지를 지울까요?"
        onClose={() => setTarget(null)}
        actions={[
          { label: '취소', tone: 'plain', onClick: () => setTarget(null) },
          {
            label: '지우기',
            tone: 'danger-fill',
            disabled: remove.isPending,
            onClick: () =>
              remove.mutate(target.id, {
                onSuccess: () => {
                  setTarget(null);
                  toast.show('배송지를 지웠어요');
                },
              }),
          },
        ]}
      >
        {target && (
          <p className="text-sm">
            {target.label || target.name} · {target.address}
            {target.isDefault && <span className="muted"> (기본 배송지는 다음 배송지가 이어받아요)</span>}
          </p>
        )}
      </ConfirmDialog>
      <Toast state={toast} />
    </section>
  );
}
