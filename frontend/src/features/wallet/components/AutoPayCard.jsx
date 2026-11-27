// 기념일 자동 배달 결제 — 「제안 → 고객 확인 → 결제」. 확인 없이 돈이 빠지지 않는다는 경고를 토글 바로 아래 고정.
//   1회 결제 한도: 엽서와 개정판처럼 금액대가 다른 제안이 같은 동의로 처리되는 걸 막는다.
import { useState } from 'react';
import BottomSheet from '../../../components/common/BottomSheet.jsx';
import Icon from '../../../components/common/Icon.jsx';
import Toggle from '../../../components/common/Toggle.jsx';
import { formatWon } from '../../../utils/format.js';
import './AutoPayCard.css';

function LimitSheet({ open, onClose, autoPay, onSave, saving }) {
  const isPreset = autoPay.limitOptions.includes(autoPay.limitAmount);
  const [choice, setChoice] = useState(isPreset ? autoPay.limitAmount : 'custom');
  const [custom, setCustom] = useState(isPreset ? '' : String(autoPay.limitAmount));
  const [error, setError] = useState(null);

  const submit = () => {
    const amount = choice === 'custom' ? Number(custom) : choice;
    if (!Number.isInteger(amount) || amount < autoPay.minLimit || amount > autoPay.maxLimit) {
      setError(`${formatWon(autoPay.minLimit)} ~ ${formatWon(autoPay.maxLimit)} 사이로 정해 주세요.`);
      return;
    }
    setError(null);
    onSave(amount, setError);
  };

  return (
    <BottomSheet open={open} onClose={onClose} title="1회 결제 한도">
      <div className="limit-sheet">
        <p className="text-xs muted">한도보다 비싼 제안은 자동 결제 대상에서 빠지고, 일반 결제로 안내해요.</p>
        <div className="chip-row" role="radiogroup" aria-label="1회 결제 한도">
          {autoPay.limitOptions.map((v) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={choice === v}
              className={`chip limit-sheet__chip${choice === v ? ' is-selected' : ''}`}
              onClick={() => setChoice(v)}
            >
              {formatWon(v)}
            </button>
          ))}
          <button
            type="button"
            role="radio"
            aria-checked={choice === 'custom'}
            className={`chip limit-sheet__chip${choice === 'custom' ? ' is-selected' : ''}`}
            onClick={() => setChoice('custom')}
          >
            직접 입력
          </button>
        </div>
        {choice === 'custom' && (
          <label className="field">
            <span className="field__label">금액 (원, 1,000원 단위)</span>
            <input
              className="input"
              inputMode="numeric"
              value={custom}
              onChange={(e) => setCustom(e.target.value.replace(/\D/g, ''))}
              placeholder={String(autoPay.minLimit)}
            />
          </label>
        )}
        {error && (
          <p className="field__error" role="alert">
            {error}
          </p>
        )}
        <button type="button" className="btn btn--primary btn--block" onClick={submit} disabled={saving}>
          저장
        </button>
      </div>
    </BottomSheet>
  );
}

export default function AutoPayCard({ autoPay, onUpdate, saving, onError }) {
  const [limitOpen, setLimitOpen] = useState(false);

  return (
    <section className="autopay card--alert" aria-labelledby="autopay-title">
      <div className="autopay__head">
        <span className="autopay__body">
          <span id="autopay-title" className="autopay__title">
            기념일 자동 배달 결제
          </span>
          <span className="autopay__sub">D-{autoPay.proposalDaysBefore}에 제안을 보내드려요</span>
        </span>
        <Toggle
          label="기념일 자동 배달 결제"
          checked={autoPay.enabled}
          disabled={saving}
          onChange={(v) => onUpdate({ enabled: v }, { onError: (e) => onError(e.message) })}
        />
      </div>
      <button type="button" className="autopay__limit" onClick={() => setLimitOpen(true)} disabled={!autoPay.enabled}>
        <span className="autopay__limit-label">1회 결제 한도</span>
        <span className="muted">{formatWon(autoPay.limitAmount)}</span>
        <Icon name="chevron" size={15} />
      </button>
      {autoPay.requiresConfirmation && (
        <p className="autopay__warn">
          <Icon name="alert" size={14} strokeWidth={2} />
          <span>확인 버튼을 누르기 전에는 결제되지 않습니다</span>
        </p>
      )}
      {limitOpen && (
        <LimitSheet
          open
          autoPay={autoPay}
          saving={saving}
          onClose={() => setLimitOpen(false)}
          onSave={(limitAmount, setError) =>
            onUpdate({ limitAmount }, { onSuccess: () => setLimitOpen(false), onError: (e) => setError(e.message) })
          }
        />
      )}
    </section>
  );
}
