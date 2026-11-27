// 진행률 막대. value 0~1
import './ProgressBar.css';

export default function ProgressBar({ value, label, tone = 'primary' }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div className={`progress progress--${tone}`}>
      <span
        className="progress__track"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
      >
        <span className="progress__fill" style={{ width: `${pct}%` }} />
      </span>
      {label && <span className="progress__label">{label}</span>}
    </div>
  );
}
