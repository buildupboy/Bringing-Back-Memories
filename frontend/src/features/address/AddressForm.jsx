// 배송지 입력 폼 — MY › 배송지 관리와 결제 화면이 같이 쓴다.
//   TODO(결제 파트): 주소 검색(우편번호 API) 붙이기. 지금은 주소를 직접 입력한다.
import { useState } from 'react';
import { formatPhoneInput, isPhoneLike } from '../../pages/my/AuthParts.jsx';
import './address.css';

export const LABEL_PRESETS = ['우리 집', '부모님 댁', '직장'];

export const EMPTY_ADDRESS = { label: '', name: '', phone: '', address: '', addressDetail: '', memo: '' };

export const isShippingComplete = (s) =>
  Boolean(s?.name?.trim() && isPhoneLike(s?.phone ?? '') && (s?.address ?? '').trim().length >= 5);

// option: { label, defaultChecked } — 폼 아래 체크박스 하나 (「기본 배송지로」 · 「배송지 목록에 저장」)
export default function AddressForm({ initial, submitLabel, pending = false, error = null, option = null, onSubmit }) {
  const [form, setForm] = useState({ ...EMPTY_ADDRESS, ...initial });
  const [checked, setChecked] = useState(Boolean(option?.defaultChecked));
  const set = (key) => (e) =>
    setForm((f) => ({ ...f, [key]: key === 'phone' ? formatPhoneInput(e.target.value) : e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    if (!isShippingComplete(form) || pending) return;
    onSubmit(
      {
        ...form,
        label: form.label.trim(),
        name: form.name.trim(),
        address: form.address.trim(),
        addressDetail: form.addressDetail.trim(),
      },
      checked,
    );
  };

  return (
    <form className="addr-form" onSubmit={submit} noValidate>
      <div className="field">
        <span className="field__label">배송지 이름 (선택)</span>
        <div className="chip-row">
          {LABEL_PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              className={`chip addr-chip${form.label === p ? ' is-on' : ''}`}
              aria-pressed={form.label === p}
              onClick={() => setForm((f) => ({ ...f, label: f.label === p ? '' : p }))}
            >
              {p}
            </button>
          ))}
        </div>
        <input
          className="input"
          value={form.label}
          onChange={set('label')}
          maxLength={12}
          placeholder="직접 입력 (예: 할머니 댁)"
          aria-label="배송지 이름 직접 입력"
        />
      </div>
      <label className="field">
        <span className="field__label">받는 분</span>
        <input className="input" value={form.name} onChange={set('name')} maxLength={20} autoComplete="name" />
      </label>
      <label className="field">
        <span className="field__label">휴대폰 번호</span>
        <input
          className="input"
          type="tel"
          inputMode="numeric"
          placeholder="010-1234-5678"
          value={form.phone}
          onChange={set('phone')}
          autoComplete="tel"
        />
      </label>
      <label className="field">
        <span className="field__label">주소</span>
        <input
          className="input"
          value={form.address}
          onChange={set('address')}
          maxLength={120}
          placeholder="도로명 또는 지번 주소"
          autoComplete="street-address"
        />
      </label>
      <label className="field">
        <span className="field__label">상세 주소 (선택)</span>
        <input className="input" value={form.addressDetail} onChange={set('addressDetail')} maxLength={60} placeholder="동 · 호수" />
      </label>

      {option && (
        <label className="addr-check">
          <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
          {option.label}
        </label>
      )}

      {error && (
        <p className="field__error" role="alert">
          {error}
        </p>
      )}

      <button type="submit" className="btn btn--primary btn--block" disabled={!isShippingComplete(form) || pending}>
        {pending ? '저장하는 중…' : submitLabel}
      </button>
    </form>
  );
}
