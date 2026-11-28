// 제작 단계 타임라인. 단계는 하드코딩하지 않고 서버가 준 steps(단계 이력)를 그대로 그린다.
//   variant="card"   N-01 프로젝트 카드용 — 끝난 단계는 최근 3개만, 남은 단계는 한 줄로
//   variant="full"   N-02 주문 추적용 — 모든 단계 + 날짜 + 「내 차례」 배지 + 「시안 보기」 버튼
import { Link } from 'react-router-dom';
import Icon from '../../components/common/Icon.jsx';
import { formatDot } from '../../utils/format.js';
import './StepTimeline.css';

function Dot({ state }) {
  return (
    <span className={`timeline__dot is-${state}`} aria-hidden="true">
      {state === 'done' && <Icon name="check" size={10} strokeWidth={3.4} />}
    </span>
  );
}

const STATE_TEXT = { done: '완료', current: '진행 중', pending: '대기' };

export default function StepTimeline({ steps, variant = 'full', projectId, projectStatus }) {
  if (variant === 'card') {
    const done = steps.filter((s) => s.state === 'done').slice(-3);
    const current = steps.find((s) => s.state === 'current');
    const pending = steps.filter((s) => s.state === 'pending');
    return (
      <ol className="timeline timeline--card">
        {done.map((s) => (
          <li key={s.key} className="timeline__item is-done">
            <Dot state="done" />
            <span>
              {s.label}
              {s.detail && ` · ${s.detail}`}
            </span>
          </li>
        ))}
        {current && (
          <li className="timeline__item is-current">
            <Dot state="current" />
            <span>{current.label}</span>
          </li>
        )}
        {pending.length > 0 && (
          <li className="timeline__item is-pending">
            <Dot state="pending" />
            <span>{pending.map((s) => s.label).join(' → ')}</span>
          </li>
        )}
      </ol>
    );
  }

  return (
    <ol className="timeline timeline--full">
      {steps.map((s, i) => {
        const isLast = i === steps.length - 1;
        const myTurn = s.needsCustomer && s.state !== 'done';
        const proofReady = s.action === 'proof' && s.state === 'current' && projectStatus === 'awaiting_approval';
        const measureReady = s.action === 'recipe_measure' && s.state === 'current';
        return (
          <li key={s.key} className={`timeline__item is-${s.state}`}>
            <Dot state={s.state} />
            <div className="timeline__body">
              <span className="timeline__label">
                {s.label}
                {s.detail && s.state !== 'pending' && <span className="timeline__detail"> · {s.detail}</span>}
              </span>
              {s.state === 'current' && s.progressText && (
                <span className="timeline__progress">{s.progressText}</span>
              )}
              {proofReady && (
                <Link to={`/records/${projectId}/proof`} className="btn btn--primary btn--sm timeline__cta">
                  시안 보기
                  <Icon name="chevron" size={14} strokeWidth={2.2} />
                </Link>
              )}
              {measureReady && (
                <Link to={`/recipe/result?measure=1&projectId=${projectId}`} className="btn btn--primary btn--sm timeline__cta">
                  계량 확인하기
                  <Icon name="chevron" size={14} strokeWidth={2.2} />
                </Link>
              )}
            </div>
            <span className="timeline__meta">
              {myTurn ? (
                <span className="badge badge--warn">내 차례</span>
              ) : s.state === 'done' ? (
                formatDot(s.occurredAt)
              ) : s.state === 'current' ? (
                <span className="timeline__now">진행 중</span>
              ) : isLast ? (
                `${formatDot(s.expectedAt)} 예정`
              ) : null}
              <span className="sr-only">{STATE_TEXT[s.state]}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
