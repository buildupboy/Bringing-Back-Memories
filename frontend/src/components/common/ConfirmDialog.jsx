// 되돌리기 어려운 동작 전에 한 번 묻는 대화상자.
//   actions: [{ label, onClick, tone: 'primary' | 'danger' | 'plain' }]
import { useEffect } from 'react';
import './ConfirmDialog.css';

export default function ConfirmDialog({ open, title, children, actions, onClose }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <section
        className="dialog"
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="dialog__title">{title}</h2>
        {children && <div className="dialog__body">{children}</div>}
        <div className="dialog__actions">
          {actions.map((a) => (
            <button
              key={a.label}
              type="button"
              className={`btn btn--${a.tone ?? 'plain'}`}
              onClick={a.onClick}
              disabled={a.disabled}
            >
              {a.label}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
