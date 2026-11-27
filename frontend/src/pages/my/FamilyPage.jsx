// Y-02 우리 가족 관리 — 인물 등록(호칭 · 관계) · 수정 · 삭제
//   호칭 그대로 쓴다 (외할머니, 큰외삼촌). 실명을 강제하지 않는다.
//   등록한 인물은 사진 정보 입력의 태그 후보가 된다. 삭제할 때는 이미 달린 태그를 어떻게 할지 묻는다.
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import Icon from '../../components/common/Icon.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import Toast, { useToast } from '../../components/common/Toast.jsx';
import '../../components/common/ui.css';
import { useAddFamily, useDeleteFamily, useFamily, useUpdateFamily } from './useMy.js';
import './FamilyPage.css';

const NAME_EXAMPLES = ['엄마', '아빠', '외할머니', '큰외삼촌', '누나'];

function MemberRow({ member, onDelete }) {
  const update = useUpdateFamily();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(member.name);
  const [relation, setRelation] = useState(member.relation ?? '');
  const [error, setError] = useState(null);

  if (!editing) {
    return (
      <li className="family-row">
        <span className={`family-row__avatar family-row__avatar--${member.photoTone % 3}`} aria-hidden="true">
          {member.name.slice(0, 1)}
        </span>
        <span className="family-row__body">
          <span className="text-sm text-strong">{member.name}</span>
          {member.relation && <span className="text-xs muted"> · {member.relation}</span>}
        </span>
        <button type="button" className="btn btn--plain btn--sm" onClick={() => setEditing(true)} aria-label={`${member.name} 수정`}>
          <Icon name="pencil" size={14} />
        </button>
        <button type="button" className="btn btn--danger btn--sm" onClick={() => onDelete(member)} aria-label={`${member.name} 삭제`}>
          <Icon name="trash" size={14} />
        </button>
      </li>
    );
  }

  return (
    <li className="family-row family-row--editing">
      <form
        className="family-form"
        onSubmit={(e) => {
          e.preventDefault();
          update.mutate(
            { id: member.id, name, relation },
            { onSuccess: () => setEditing(false), onError: (err) => setError(err.message) },
          );
        }}
      >
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={20} aria-label="호칭" required />
        <input className="input" value={relation} onChange={(e) => setRelation(e.target.value)} maxLength={20} aria-label="관계" placeholder="관계 (선택)" />
        {error && <span className="field__error">{error}</span>}
        <div className="btn-row">
          <button type="button" className="btn btn--plain btn--sm" onClick={() => setEditing(false)}>
            취소
          </button>
          <button type="submit" className="btn btn--primary btn--sm" disabled={update.isPending}>
            저장
          </button>
        </div>
      </form>
    </li>
  );
}

export default function FamilyPage() {
  const [params] = useSearchParams();
  const query = useFamily();
  const add = useAddFamily();
  const remove = useDeleteFamily();
  const toast = useToast();
  const nameRef = useRef(null);
  const [name, setName] = useState('');
  const [relation, setRelation] = useState('');
  const [error, setError] = useState(null);
  const [target, setTarget] = useState(null);

  useEffect(() => {
    if (params.get('add')) nameRef.current?.focus();
  }, [params]);

  const submit = (e) => {
    e.preventDefault();
    setError(null);
    add.mutate(
      { name, relation },
      {
        onSuccess: (m) => {
          setName('');
          setRelation('');
          toast.show(`${m.name}을(를) 등록했어요`);
        },
        onError: (err) => setError(err.message),
      },
    );
  };

  const doDelete = (tags) =>
    remove.mutate(
      { id: target.id, tags },
      {
        onSuccess: () => {
          toast.show(`${target.name}을(를) 지웠어요`);
          setTarget(null);
        },
      },
    );

  return (
    <section className="page">
      <PageHeader title="우리 가족" backTo="/my" />
      <p className="text-sm muted">등록하면 사진 정보를 입력할 때 인물 태그로 바로 골라 쓸 수 있어요.</p>

      <form className="card family-form" onSubmit={submit}>
        <h2 className="section-title">가족 추가</h2>
        <label className="field">
          <span className="field__label">호칭</span>
          <input
            ref={nameRef}
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={20}
            placeholder="예) 외할머니"
            required
          />
          <span className="field__hint">부르는 그대로 적어주세요. 실명은 안 적어도 돼요.</span>
        </label>
        <div className="chip-row">
          {NAME_EXAMPLES.map((ex) => (
            <button key={ex} type="button" className="chip" onClick={() => setName(ex)}>
              {ex}
            </button>
          ))}
        </div>
        <label className="field">
          <span className="field__label">관계 (선택)</span>
          <input className="input" value={relation} onChange={(e) => setRelation(e.target.value)} maxLength={20} placeholder="예) 외조모" />
        </label>
        {/* TODO: 대표 사진 등록 — 보관함 사진에서 고르기 (인물 태그와 함께 MVP 이후) */}
        {error && (
          <p className="field__error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn btn--primary btn--block" disabled={add.isPending}>
          등록하기
        </button>
      </form>

      <QueryState query={query}>
        {(family) => (
          <section>
            <h2 className="section-title">등록한 가족 {family.length}명</h2>
            {family.length === 0 ? (
              <p className="notice text-sm">아직 등록한 가족이 없어요.</p>
            ) : (
              <ul className="list-group family-list">
                {family.map((m) => (
                  <MemberRow key={m.id} member={m} onDelete={setTarget} />
                ))}
              </ul>
            )}
          </section>
        )}
      </QueryState>

      <ConfirmDialog
        open={Boolean(target)}
        title={`${target?.name ?? ''}을(를) 지울까요?`}
        onClose={() => setTarget(null)}
        actions={[
          { label: '태그는 글자로 남기기', tone: 'plain', onClick: () => doDelete('keep'), disabled: remove.isPending },
          { label: '태그도 지우기', tone: 'danger-fill', onClick: () => doDelete('remove'), disabled: remove.isPending },
        ]}
      >
        이 사람이 태그된 사진이 있다면 어떻게 할까요? 기념일에 연결된 경우 연결만 풀려요.
      </ConfirmDialog>
      <Toast state={toast} />
    </section>
  );
}
