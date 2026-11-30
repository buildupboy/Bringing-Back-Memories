// N-03 시안 확인 — 펼침 미리보기 · 쪽 넘기기 · 수정 요청 / 이대로 확정
//   들어오는 길: N-01 「확인하기 ›」 · N-02 타임라인 「시안 보기」 · 푸시 알림/홈 배너
//   규칙(서버가 canApprove · canRevise · canCancelApproval 로 내려준다)
//     확인 대기 → 수정 가능(2회 무료) / 확정 → 1시간 안에만 취소 / 인쇄 중 → 읽기 전용
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import Toast, { useToast } from '../../components/common/Toast.jsx';
import '../../components/common/ui.css';
import { formatDateTime, formatDday, formatFullDate, formatTime } from '../../utils/format.js';
import ProofSpread, { toSpreads } from './ProofSpread.jsx';
import { useApproveProof, useCancelApproval, useDemoRedeliver, useProof } from './useRecords.js';
import './ProofPage.css';

function StatusNotice({ proof, onCancel, cancelling, onRedeliver, redelivering }) {
  if (proof.status === 'confirmed') {
    return (
      <div className="notice notice--ok" role="status">
        <p>
          <b>확정했어요.</b> {proof.canCancelApproval && `${formatTime(proof.cancelDeadline)}까지는 취소할 수 있어요.`}
          {proof.confirmedBy === 'auto' && ' 응답 기한이 지나 자동으로 확정됐어요.'}
        </p>
        {proof.canCancelApproval && (
          <button type="button" className="btn btn--plain btn--sm" onClick={onCancel} disabled={cancelling}>
            확정 취소하기
          </button>
        )}
      </div>
    );
  }
  if (proof.status === 'printing') {
    return (
      <div className="notice" role="status">
        <p>
          <b>이미 인쇄가 시작됐어요.</b> 내용은 바꿀 수 없어요. 제작 결함이 보이면 문의하기로 알려주세요.
        </p>
        <Link to="/my/support" className="btn btn--plain btn--sm">
          문의하기
        </Link>
      </div>
    );
  }
  if (proof.status === 'revising') {
    return (
      <div className="notice" role="status">
        <p>
          <b>요청하신 내용으로 다시 만들고 있어요.</b> 새 시안이 도착하면 알려드릴게요.
        </p>
        {import.meta.env.DEV && (
          <button type="button" className="btn btn--plain btn--sm" onClick={onRedeliver} disabled={redelivering}>
            [시연] 운영자 재작업 완료
          </button>
        )}
      </div>
    );
  }
  return null;
}

export default function ProofPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const query = useProof(projectId);
  const approve = useApproveProof(projectId);
  const cancel = useCancelApproval(projectId);
  const redeliver = useDemoRedeliver(projectId);
  const toast = useToast();
  const [spreadIndex, setSpreadIndex] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [checked, setChecked] = useState(false); // 확정 전 「다 확인했어요」 체크

  const proof = query.data;
  const right = proof && proof.canRevise
    ? `수정 ${proof.remainingFree}회 남음 · ${formatDday(proof.dday)}`
    : proof
      ? `${proof.version}번째 시안`
      : null;

  const onApprove = () =>
    approve.mutate(undefined, {
      onSuccess: () => {
        setConfirmOpen(false);
        toast.show('확정했어요 · 1시간 안에는 취소할 수 있어요');
      },
      onError: (e) => {
        setConfirmOpen(false);
        toast.show(e.message);
      },
    });

  return (
    <section className={`page${proof?.canApprove ? ' page--with-action-bar' : ''}`}>
      <PageHeader title="시안 확인" backTo={`/records/${projectId}`} right={right} />
      <QueryState query={query}>
        {(data) => {
          const spreads = toSpreads(data.pages);
          const current = Math.min(spreadIndex, spreads.length - 1);
          return (
            <>
              {/* 이 시안이 무엇인지 — 작업을 다 마친 최종 결과이고, 이대로 인쇄된다 */}
              {['awaiting', 'revising'].includes(data.status) && (
                <div className="notice proof-final" role="note">
                  <p>
                    <b>{data.madeBy} 모두 마친 최종 결과예요.</b>
                    <br />
                    이 시안 그대로 인쇄돼요. 사진 · 이름 · 날짜 · 문구를 지금 꼼꼼히 확인해 주세요.
                  </p>
                </div>
              )}

              {data.source === 'album' && (
                <div className="card proof-cover">
                  {data.cover?.imageUrl && <img className="proof-cover__image" src={data.cover.imageUrl} alt="표지 사진" />}
                  <div>
                    <p className="text-strong">표지 · {data.cover?.title}</p>
                    <p className="muted text-sm">사진첩에서 만든 표지와 고른 사진 순서 그대로예요</p>
                  </div>
                </div>
              )}
              <ProofSpread
                spreads={spreads}
                index={current}
                pageCount={data.pageCount}
                onChange={setSpreadIndex}
              />

              <StatusNotice
                proof={data}
                onCancel={() =>
                  cancel.mutate(undefined, {
                    onSuccess: () => toast.show('확정을 취소했어요. 다시 확인해 주세요'),
                    onError: (e) => toast.show(e.message),
                  })
                }
                cancelling={cancel.isPending}
                onRedeliver={() => redeliver.mutate(undefined, { onSuccess: () => toast.show('새 시안이 도착했어요') })}
                redelivering={redeliver.isPending}
              />

              {data.canApprove && (
                <div className="card--alert proof-warning">
                  <p>
                    <b>확정하면 되돌릴 수 없어요.</b>
                    <br />
                    확정 후 1시간 안에만 취소할 수 있어요. 1시간이 지나면 인쇄가 시작되고, 그 뒤에는 취소도 수정도 할 수 없어요.
                  </p>
                  <p className="proof-warning__due">
                    {formatFullDate(data.dueAt)}까지 응답이 없으면 {formatFullDate(data.autoConfirmAt)}에 자동으로 확정돼요.
                  </p>
                </div>
              )}

              {data.revisions.length > 0 && (
                <section className="card">
                  <h2 className="section-title">보낸 수정 요청</h2>
                  <ul className="proof-revisions">
                    {data.revisions.map((r) => (
                      <li key={r.id}>
                        <span className="text-xs muted">
                          {r.version}번째 시안 · {formatDateTime(r.createdAt)}
                          {r.fee > 0 && ' · 유료'}
                        </span>
                        <p className="text-sm">
                          {r.pages.join(', ')}쪽{r.chips.length > 0 && ` · ${r.chips.join(', ')}`}
                          {r.message && ` — ${r.message}`}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {data.canApprove && (
                <div className="action-bar">
                  <button
                    type="button"
                    className="btn btn--plain"
                    onClick={() => navigate(`/records/${projectId}/proof/revise?page=${spreads[current][0].no}`)}
                  >
                    수정 요청
                  </button>
                  <button type="button" className="btn btn--primary btn--grow" onClick={() => setConfirmOpen(true)}>
                    이대로 확정
                  </button>
                </div>
              )}

              <ConfirmDialog
                open={confirmOpen}
                title="이대로 인쇄할까요?"
                onClose={() => {
                  setConfirmOpen(false);
                  setChecked(false);
                }}
                actions={[
                  {
                    label: '다시 볼게요',
                    tone: 'plain',
                    onClick: () => {
                      setConfirmOpen(false);
                      setChecked(false);
                    },
                  },
                  { label: '확정하기', tone: 'primary', onClick: onApprove, disabled: approve.isPending || !checked },
                ]}
              >
                <p>
                  {data.madeBy} 마친 이 시안 그대로 인쇄해요. 확정 후 <b>1시간 안에만 취소</b>할 수 있고, 인쇄가 시작되면 취소도
                  수정도 할 수 없어요.
                </p>
                <label className="proof-confirm-check">
                  <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
                  <span>{data.pageCount}쪽을 모두 확인했고, 이대로 인쇄해도 괜찮아요</span>
                </label>
              </ConfirmDialog>
            </>
          );
        }}
      </QueryState>
      <Toast state={toast} />
    </section>
  );
}
