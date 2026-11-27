// N-04 시안 수정 요청 — 쪽 지정 + 요청 내용. 「확인 대기」 상태에서만 열린다.
//   요청이 들어가면 프로젝트가 「수정 작업 중」으로 돌아가고 예상 도착일이 다시 계산된다.
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import '../../components/common/ui.css';
import { formatDday, formatFullDate, formatWon } from '../../utils/format.js';
import ProofSpread, { toSpreads } from './ProofSpread.jsx';
import { useProof, useRequestRevision } from './useRecords.js';
import './ProofRevisionPage.css';

export default function ProofRevisionPage() {
  const { projectId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const query = useProof(projectId);
  const revise = useRequestRevision(projectId);

  const startPage = Number(params.get('page')) || 1;
  const [spreadIndex, setSpreadIndex] = useState(Math.floor((startPage - 1) / 2));
  const [pages, setPages] = useState([]);
  const [chips, setChips] = useState([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(null);
  const [feeDialog, setFeeDialog] = useState(null);

  const toggle = (list, setList, value) =>
    setList(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  const submit = (acceptExtraFee = false) => {
    setError(null);
    if (pages.length === 0) return setError('고칠 쪽을 미리보기에서 눌러 골라주세요.');
    if (chips.length === 0 && !message.trim()) return setError('어떻게 고칠지 골라주거나 적어주세요.');
    revise.mutate(
      { pages, chips, message, acceptExtraFee },
      {
        onSuccess: () => navigate(`/records/${projectId}/proof`, { replace: true }),
        onError: (e) => {
          if (e.code === 'REVISION_FEE_REQUIRED') setFeeDialog(e.message);
          else setError(e.message);
        },
      },
    );
  };

  return (
    <section className="page page--with-action-bar">
      <PageHeader title="어디를 고칠까요?" backTo={`/records/${projectId}/proof`} />
      <QueryState query={query}>
        {(proof) => {
          if (!proof.canRevise) {
            return (
              <div className="notice" role="status">
                <p>지금은 수정 요청을 받을 수 없어요. {proof.status === 'printing' && '이미 인쇄가 시작됐어요.'}</p>
                <Link to="/my/support" className="btn btn--plain btn--sm">
                  문의하기
                </Link>
              </div>
            );
          }
          const spreads = toSpreads(proof.pages);
          return (
            <>
              {/* 응답 기한이 지나면 자동 확정되므로 남은 기한을 위에 고정한다 */}
              <div className="revise-due" role="status">
                <span className="badge badge--danger">{formatDday(proof.dday)}</span>
                <span>
                  {formatFullDate(proof.dueAt)}까지 응답해 주세요 ·{' '}
                  {proof.remainingFree > 0
                    ? `수정은 ${proof.freeRevisions}회까지 무료예요 (${proof.remainingFree}회 남음)`
                    : `무료 수정을 모두 썼어요 · 추가 ${formatWon(proof.extraFee)}`}
                </span>
              </div>

              <div>
                <h2 className="section-title">1. 고칠 쪽을 눌러주세요</h2>
                <ProofSpread
                  spreads={spreads}
                  index={Math.min(spreadIndex, spreads.length - 1)}
                  pageCount={proof.pageCount}
                  onChange={setSpreadIndex}
                  selectable
                  selectedPages={pages}
                  onTogglePage={(no) => toggle(pages, setPages, no)}
                />
                <p className="field__hint revise-picked">
                  {pages.length > 0 ? `고른 쪽:${[...pages].sort((a, b) => a - b).join(', ')}쪽` : '아직 고른 쪽이 없어요'}
                </p>
              </div>

              <div className="field">
                <h2 className="section-title">2. 어떻게 고칠까요?</h2>
                <div className="chip-row">
                  {proof.chips.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      className={`chip${chips.includes(chip) ? ' is-selected' : ''}`}
                      aria-pressed={chips.includes(chip)}
                      onClick={() => toggle(chips, setChips, chip)}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
                <label className="sr-only" htmlFor="revise-message">
                  요청 내용
                </label>
                <textarea
                  id="revise-message"
                  className="textarea"
                  maxLength={500}
                  placeholder="예) 12쪽 왼쪽 사진을 결혼식 사진으로 바꿔주세요"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
                <span className="field__hint">{message.length} / 500</span>
              </div>

              {error && (
                <p className="field__error" role="alert">
                  {error}
                </p>
              )}

              <div className="action-bar">
                <button type="button" className="btn btn--primary" onClick={() => submit(false)} disabled={revise.isPending}>
                  {revise.isPending ? '보내는 중…' : '요청 보내기'}
                </button>
              </div>

              <ConfirmDialog
                open={Boolean(feeDialog)}
                title="추가 비용이 들어요"
                onClose={() => setFeeDialog(null)}
                actions={[
                  { label: '그만두기', tone: 'plain', onClick: () => setFeeDialog(null) },
                  {
                    label: `${formatWon(proof.extraFee)} 내고 요청`,
                    tone: 'primary',
                    onClick: () => {
                      setFeeDialog(null);
                      submit(true);
                    },
                  },
                ]}
              >
                {feeDialog}
              </ConfirmDialog>
            </>
          );
        }}
      </QueryState>
    </section>
  );
}
