// 결제 화면 배송지 선택 (굿즈픽 M-08 「선택 모드」) — 저장된 배송지에서 고르거나 새로 입력한다.
//   새로 입력할 때 「배송지 목록에 저장」을 켜 두면 MY › 배송지 관리에도 남는다.
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import BottomSheet from '../../components/common/BottomSheet.jsx';
import Icon from '../../components/common/Icon.jsx';
import { useAddAddress } from '../../pages/my/useMy.js';
import AddressForm from './AddressForm.jsx';
import './address.css';

export function AddressSummary({ address }) {
  return (
    <span className="addr-summary">
      <span className="addr-summary__head">
        {address.label && <span className="addr-summary__label">{address.label}</span>}
        {address.isDefault && <span className="badge badge--muted">기본</span>}
      </span>
      <span className="addr-summary__who">
        {address.name} · {address.phone}
      </span>
      <span className="addr-summary__addr">
        {address.address}
        {address.addressDetail ? ` ${address.addressDetail}` : ''}
      </span>
    </span>
  );
}

export default function AddressPickerSheet({ addresses, selectedId, current, onClose, onPick, allowNew = true }) {
  const add = useAddAddress();
  const location = useLocation();
  const [mode, setMode] = useState(allowNew && addresses.length === 0 ? 'new' : 'list');
  const [picked, setPicked] = useState(selectedId ?? addresses.find((a) => a.isDefault)?.id ?? null);

  const choose = () => {
    const a = addresses.find((x) => x.id === picked);
    if (!a) return;
    onPick({ addressId: a.id, name: a.name, phone: a.phone, address: a.address, addressDetail: a.addressDetail, memo: a.memo });
  };

  const saveNew = (form, save) => {
    if (!save) return onPick({ ...form, addressId: null });
    add.mutate(form, {
      onSuccess: (created) => onPick({ ...form, addressId: created.id }),
    });
  };

  return (
    <BottomSheet open onClose={onClose} title={mode === 'list' ? '배송지 선택' : '새 배송지'}>
      {mode === 'list' ? (
        <>
          <ul className="addr-pick" role="radiogroup" aria-label="저장된 배송지">
            {addresses.map((a) => (
              <li key={a.id}>
                <label className={`addr-pick__item${picked === a.id ? ' is-selected' : ''}`}>
                  <input type="radio" name="address" checked={picked === a.id} onChange={() => setPicked(a.id)} />
                  <AddressSummary address={a} />
                </label>
              </li>
            ))}
          </ul>
          {allowNew && <button type="button" className="addr-add" onClick={() => setMode('new')}>
            <Icon name="plus" size={15} /> 새 배송지 입력
          </button>}
          <div className="addr-pick__foot">
            <Link to="/my/addresses" state={{ from: location.pathname + location.search }} className="addr-manage">
              배송지 관리
            </Link>
            <button type="button" className="btn btn--primary" onClick={choose} disabled={!addresses.some((address) => address.id === picked)}>
              이 배송지로 받을게요
            </button>
          </div>
        </>
      ) : (
        <>
          {addresses.length > 0 && (
            <button type="button" className="addr-back" onClick={() => setMode('list')}>
              <Icon name="back" size={15} /> 저장된 배송지에서 고르기
            </button>
          )}
          <AddressForm
            initial={current && !current.addressId ? current : { name: current?.name ?? '', phone: current?.phone ?? '' }}
            submitLabel="이 주소로 받을게요"
            pending={add.isPending}
            error={add.error?.message}
            option={{ label: '배송지 목록에 저장하고 다음에도 쓰기', defaultChecked: true }}
            onSubmit={saveNew}
          />
        </>
      )}
    </BottomSheet>
  );
}
