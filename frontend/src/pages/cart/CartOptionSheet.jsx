// 옵션 변경 시트 — 표지 · 권수 할인 · 디지털본 · 선물 포장과 메시지
import { useState } from 'react';
import BottomSheet from '../../components/common/BottomSheet.jsx';
import { productLabel, won } from './CartUI.jsx';
import { useCartOptions } from './useCartQueries.js';
import './CartOptionSheet.css';

const QUICK_QUANTITIES = [1, 2, 3];

// 시트 안에서 고르는 동안 보여 줄 미리보기 금액. 저장 뒤에는 서버(get_cart) 금액이 기준이다.
function previewPrice(options, draft, extras) {
  const cover = options.covers.find((c) => c.code === draft.coverOption);
  const unit = options.startPrice + (cover?.priceDelta ?? 0) + (extras?.perCopy ?? 0);
  return Math.round(
    unit +
      unit * (draft.quantity - 1) * (1 - options.extraCopyRate) +
      (extras?.once ?? 0) +
      (draft.addDigital && options.digital ? options.digital.priceDelta : 0) +
      (draft.giftWrap ? options.giftWrap?.priceDelta ?? 0 : 0),
  );
}

const signed = (n) => (n === 0 ? '기본' : `${n > 0 ? '+' : '−'}${Math.abs(n).toLocaleString('ko-KR')}원`);

export default function CartOptionSheet({ item, saving, onClose, onSave }) {
  const { data: options, isPending } = useCartOptions(item.productType);
  const [draft, setDraft] = useState({
    coverOption: item.coverOption,
    quantity: item.quantity,
    addDigital: item.addDigital,
    giftWrap: item.giftWrap,
    giftMessage: item.giftMessage ?? '',
  });
  const [customQty, setCustomQty] = useState(!QUICK_QUANTITIES.includes(item.quantity));
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const discount = options ? `−${options.extraCopyRate * 100}%` : '';

  return (
    <BottomSheet open onClose={onClose} title="옵션 변경">
      <p className="cart-sheet__sub">
        {item.title} · {productLabel(item.productType)}
      </p>

      {isPending || !options ? (
        <p className="cart-sheet__sub">불러오는 중…</p>
      ) : (
        <div className="cart-sheet">
          {options.covers.length > 0 && (
            <fieldset className="cart-sheet__group">
              <legend>표지</legend>
              <div className="cart-sheet__choices cart-sheet__choices--3">
                {options.covers.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    className={`cart-choice${draft.coverOption === c.code ? ' is-active' : ''}`}
                    aria-pressed={draft.coverOption === c.code}
                    onClick={() => set({ coverOption: c.code })}
                  >
                    <strong>{c.label}</strong>
                    <small>{signed(c.priceDelta)}</small>
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          <fieldset className="cart-sheet__group">
            <legend>권수</legend>
            <div className="cart-sheet__choices cart-sheet__choices--4">
              {QUICK_QUANTITIES.map((q) => (
                <button
                  key={q}
                  type="button"
                  className={`cart-choice${!customQty && draft.quantity === q ? ' is-active' : ''}`}
                  aria-pressed={!customQty && draft.quantity === q}
                  onClick={() => {
                    setCustomQty(false);
                    set({ quantity: q });
                  }}
                >
                  <strong>{q}권</strong>
                  {q > 1 && <small>{q === 2 ? `둘째 권 ${discount}` : discount}</small>}
                </button>
              ))}
              <button
                type="button"
                className={`cart-choice${customQty ? ' is-active' : ''}`}
                aria-pressed={customQty}
                onClick={() => setCustomQty(true)}
              >
                <strong>직접 입력</strong>
              </button>
            </div>
            {customQty && (
              <label className="cart-sheet__qty">
                <input
                  type="number"
                  min={1}
                  max={options.maxQuantity}
                  value={draft.quantity}
                  onChange={(e) => set({ quantity: Math.min(options.maxQuantity, Math.max(1, Number(e.target.value) || 1)) })}
                />
                권 <small>(최대 {options.maxQuantity}권)</small>
              </label>
            )}
          </fieldset>

          {options.digital && (
            <ToggleRow
              label={options.digital.label}
              desc={`${options.digital.desc} · +${won(options.digital.priceDelta)}`}
              checked={draft.addDigital}
              onChange={(v) => set({ addDigital: v })}
            />
          )}
          {options.giftWrap && <ToggleRow
            label={options.giftWrap.label}
            desc={`${options.giftWrap.desc} · +${won(options.giftWrap.priceDelta)}`}
            checked={draft.giftWrap}
            onChange={(v) => set({ giftWrap: v })}
          />}
          {draft.giftWrap && options.giftWrap && (
            <input
              className="cart-sheet__message"
              maxLength={100}
              placeholder="카드에 적을 말 (100자까지)"
              value={draft.giftMessage}
              onChange={(e) => set({ giftMessage: e.target.value })}
            />
          )}

          <button
            type="button"
            className="cart-sheet__save"
            disabled={saving}
            onClick={() => onSave({ ...draft, giftMessage: draft.giftWrap ? draft.giftMessage.trim() || null : null })}
          >
            변경하기 <small>{won(previewPrice(options, draft, item.priceExtras))}</small>
          </button>
        </div>
      )}
    </BottomSheet>
  );
}

function ToggleRow({ label, desc, checked, onChange }) {
  return (
    <div className="cart-sheet__toggle">
      <span>
        <strong>{label}</strong>
        <small>{desc}</small>
      </span>
      <button type="button" role="switch" aria-checked={checked} aria-label={label} className="cart-switch" onClick={() => onChange(!checked)}>
        <span />
      </button>
    </div>
  );
}
