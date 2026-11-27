// Y-03 기념일 관리 — 이름 · 날짜 · 매년 반복 · 대상 인물 · 알림 시점(D-30 / D-14 / D-7)
//   등록하면 홈의 D-day 배너와 기념일 제안(A-01)이 작동한다.
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import Icon from '../../components/common/Icon.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import Toast, { useToast } from '../../components/common/Toast.jsx';
import Toggle from '../../components/common/Toggle.jsx';
import '../../components/common/ui.css';
import { formatDday, formatFullDate } from '../../utils/format.js';
import { useAddAnniversary, useAnniversaries, useDeleteAnniversary, useFamily, useUpdateAnniversary } from './useMy.js';
import './AnniversariesPage.css';

const NOTIFY_OPTIONS = [30, 14, 7];
const EMPTY = { name: '', date: '', repeatYearly: true, familyMemberId: '', notifyDaysBefore: [14, 7] };

const toDateInput = (a) =>
  `${a.year ?? new Date().getFullYear()}-${String(a.month).padStart(2, '0')}-${String(a.day).padStart(2, '0')}`;

function AnniversaryForm({ initial, family, onSubmit, onCancel, pending, error }) {
  const [form, setForm] = useState(initial);
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const toggleNotify = (d) =>
    set('notifyDaysBefore', form.notifyDaysBefore.includes(d) ? form.notifyDaysBefore.filter((x) => x !== d) : [...form.notifyDaysBefore, d]);

  return (
    <form
      className="card anniv-form"
      onSubmit={(e) => {
        e.preventDefault();
        const [year, month, day] = form.date.split('-').map(Number);
        onSubmit({
          name: form.name,
          month,
          day,
          year: form.repeatYearly ? null : year,
          repeatYearly: form.repeatYearly,
          familyMemberId: form.familyMemberId || null,
          notifyDaysBefore: form.notifyDaysBefore,
        });
      }}
    >
      <label className="field">
        <span className="field__label">기념일 이름</span>
        <input className="input" value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={30} placeholder="예) 엄마 생신" required />
      </label>
      <label className="field">
        <span className="field__label">날짜</span>
        <input className="input" type="date" value={form.date} onChange={(e) => set('date', e.target.value)} required />
        <span className="field__hint">매년 반복이면 연도는 상관없어요 (양력 기준)</span>
      </label>
      <div className="anniv-form__toggle">
        <span className="text-sm text-strong">매년 반복</span>
        <Toggle label="매년 반복" checked={form.repeatYearly} onChange={(v) => set('repeatYearly', v)} />
      </div>
      <label className="field">
        <span className="field__label">대상 인물 (선택)</span>
        <select className="select" value={form.familyMemberId} onChange={(e) => set('familyMemberId', e.target.value)}>
          <option value="">선택 안 함</option>
          {family.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </label>
      <div className="field">
        <span className="field__label">언제 알려드릴까요?</span>
        <div className="chip-row" role="group" aria-label="알림 시점">
          {NOTIFY_OPTIONS.map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={form.notifyDaysBefore.includes(d)}
              className={`chip${form.notifyDaysBefore.includes(d) ? ' is-selected' : ''}`}
              onClick={() => toggleNotify(d)}
            >
              D-{d}
            </button>
          ))}
        </div>
        <span className="field__hint">제작 기간을 거꾸로 세서 미리 시안을 만들어 두고 알려드려요.</span>
      </div>
      {error && (
        <p className="field__error" role="alert">
          {error}
        </p>
      )}
      <div className="btn-row">
        {onCancel && (
          <button type="button" className="btn btn--plain" onClick={onCancel}>
            취소
          </button>
        )}
        <button type="submit" className="btn btn--primary" disabled={pending}>
          {initial.id ? '저장' : '등록하고 알림 받기'}
        </button>
      </div>
    </form>
  );
}

export default function AnniversariesPage() {
  const [params] = useSearchParams();
  const list = useAnniversaries();
  const family = useFamily();
  const add = useAddAnniversary();
  const update = useUpdateAnniversary();
  const remove = useDeleteAnniversary();
  const toast = useToast();
  const [adding, setAdding] = useState(Boolean(params.get('add')));
  const [editing, setEditing] = useState(null);
  const [target, setTarget] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => setError(null), [adding, editing]);

  return (
    <section className="page">
      <PageHeader title="기념일" backTo="/my" />
      <p className="text-sm muted">등록된 기념일에만 미리 만든 선물을 제안해요. 자주 보내지 않아요.</p>

      {adding ? (
        <AnniversaryForm
          initial={EMPTY}
          family={family.data ?? []}
          pending={add.isPending}
          error={error}
          onCancel={() => setAdding(false)}
          onSubmit={(body) =>
            add.mutate(body, {
              onSuccess: (a) => {
                setAdding(false);
                toast.show(`${a.name}을(를) 등록했어요 · ${formatDday(a.dday)}`);
              },
              onError: (e) => setError(e.message),
            })
          }
        />
      ) : (
        <button type="button" className="btn btn--outline btn--block" onClick={() => setAdding(true)}>
          <Icon name="calendar" size={18} /> 기념일 추가하고 알림 받기
        </button>
      )}

      <QueryState query={list}>
        {(items) =>
          items.length === 0 ? (
            <p className="notice text-sm">아직 등록한 기념일이 없어요.</p>
          ) : (
            <ul className="anniv-list">
              {items.map((a) =>
                editing === a.id ? (
                  <li key={a.id}>
                    <AnniversaryForm
                      initial={{
                        id: a.id,
                        name: a.name,
                        date: toDateInput(a),
                        repeatYearly: a.repeatYearly,
                        familyMemberId: a.familyMemberId ?? '',
                        notifyDaysBefore: a.notifyDaysBefore,
                      }}
                      family={family.data ?? []}
                      pending={update.isPending}
                      error={error}
                      onCancel={() => setEditing(null)}
                      onSubmit={(body) =>
                        update.mutate(
                          { id: a.id, ...body },
                          { onSuccess: () => setEditing(null), onError: (e) => setError(e.message) },
                        )
                      }
                    />
                  </li>
                ) : (
                  <li key={a.id} className="card anniv-item">
                    <span className={`badge ${a.dday !== null && a.dday >= 0 && a.dday <= 30 ? 'badge--solid' : 'badge--muted'}`}>
                      {a.dday !== null && a.dday < 0 ? '지남' : formatDday(a.dday)}
                    </span>
                    <span className="anniv-item__body">
                      <span className="text-sm text-strong">{a.name}</span>
                      <span className="text-xs muted">
                        {formatFullDate(a.nextDate)}
                        {a.repeatYearly && ' · 매년'}
                        {a.familyMemberName && ` · ${a.familyMemberName}`}
                        {' · 알림 '}
                        {a.notifyDaysBefore.map((d) => `D-${d}`).join(', ')}
                      </span>
                    </span>
                    <button type="button" className="btn btn--plain btn--sm" onClick={() => setEditing(a.id)} aria-label={`${a.name} 수정`}>
                      <Icon name="pencil" size={14} />
                    </button>
                    <button type="button" className="btn btn--danger btn--sm" onClick={() => setTarget(a)} aria-label={`${a.name} 삭제`}>
                      <Icon name="trash" size={14} />
                    </button>
                  </li>
                ),
              )}
            </ul>
          )
        }
      </QueryState>

      <ConfirmDialog
        open={Boolean(target)}
        title={`${target?.name ?? ''}을(를) 지울까요?`}
        onClose={() => setTarget(null)}
        actions={[
          { label: '그대로 둘게요', tone: 'plain', onClick: () => setTarget(null) },
          {
            label: '지우기',
            tone: 'danger-fill',
            disabled: remove.isPending,
            onClick: () => remove.mutate(target.id, { onSuccess: () => setTarget(null) }),
          },
        ]}
      >
        지우면 이 기념일 알림과 선물 제안도 더 이상 오지 않아요.
      </ConfirmDialog>
      <Toast state={toast} />
    </section>
  );
}
