// N-01 내 기록 · 진행 중
//   - 지금 해야 할 일: 고객이 응답하지 않으면 다음 단계로 못 넘어가는 항목만. 없으면 박스를 통째로 숨긴다.
//   - 카드 정렬(서버): 할 일 있는 것 → 진행 중 → 최근 순
import { Link } from 'react-router-dom';
import Icon from '../../components/common/Icon.jsx';
import PhotoTile from '../../components/common/PhotoTile.jsx';
import ProgressBar from '../../components/common/ProgressBar.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import { formatDday, formatMonthDay } from '../../utils/format.js';
import StepTimeline from './StepTimeline.jsx';
import { todoLink, useProjects } from './useRecords.js';
import './InProgressPage.css';

function TodoBox({ todos }) {
  if (todos.length === 0) return null; // 빈 박스는 불안만 준다
  return (
    <section className="todo-box card--alert" aria-labelledby="todo-title">
      <h2 id="todo-title" className="todo-box__title">
        <span className="todo-box__dot" aria-hidden="true" />
        지금 해야 할 일 {todos.length}
      </h2>
      <ul className="todo-box__list">
        {todos.map((todo) => (
          <li key={`${todo.type}-${todo.projectId}`}>
            <Link to={todoLink(todo)} className="todo-item">
              <Icon
                name={todo.type === 'proof' ? 'proof' : 'question'}
                className={todo.type === 'proof' ? 'todo-item__icon is-warn' : 'todo-item__icon'}
              />
              <span className="todo-item__body">
                <span className="todo-item__title">
                  {todo.title}
                  {todo.dday !== null && <span className="badge badge--danger">{formatDday(todo.dday)}</span>}
                </span>
                <span className="todo-item__desc">
                  {todo.projectTitle} · {todo.description}
                </span>
              </span>
              {/* 누를 수 있는 자리임을 드러내는 버튼 (피드백 반영) */}
              <span className="todo-item__cta">
                확인하기
                <Icon name="chevron" size={14} strokeWidth={2.2} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function arrivalText(project) {
  if (project.status === 'collecting' || project.status === 'draft') return null;
  return project.expectedArrivalAt ? `${formatMonthDay(project.expectedArrivalAt)} 도착 예정` : null;
}

function FeaturedCard({ project }) {
  const sub = [project.currentStep?.progressText, arrivalText(project)].filter(Boolean).join(' · ');
  return (
    <Link to={`/records/${project.id}`} className="project-card card">
      <div className="project-card__head">
        <PhotoTile tone={project.thumbTone} className="project-card__thumb" />
        <div className="project-card__meta">
          <h2 className="project-card__title">{project.title}</h2>
          <p className="project-card__info">
            {[project.productLabel, project.intakeLabel, project.orderNo && `주문 ${project.orderNo}`]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
      </div>
      <div className="project-card__progress">
        <ProgressBar
          value={project.progress.done / project.progress.total}
          label={`${project.progress.done} / ${project.progress.total}단계`}
        />
      </div>
      <p className="project-card__headline">{project.headline}</p>
      {sub && <p className="project-card__sub">{sub}</p>}
      <StepTimeline steps={project.steps} variant="card" />
    </Link>
  );
}

function CompactCard({ project }) {
  const collecting = project.status === 'collecting';
  const to = collecting ? `/gather/${project.id}` : `/records/${project.id}`;
  const desc = collecting
    ? '가족과 사진을 모으는 중 · 수집 현황 보기'
    : `${project.currentStep?.label ?? project.statusLabel} · ${project.progress.done} / ${project.progress.total}단계`;
  return (
    <Link to={to} className="row-link">
      <PhotoTile tone={project.thumbTone} className="project-card__thumb project-card__thumb--sm" />
      <span className="row-link__body">
        <span className="row-link__title">{project.title}</span>
        <span className="row-link__desc">{desc}</span>
      </span>
      <Icon name="chevron" size={16} className="row-link__chevron" />
    </Link>
  );
}

export default function InProgressPage() {
  const query = useProjects('in_progress');

  return (
    <QueryState query={query}>
      {({ items, todos }) => {
        if (items.length === 0) {
          return (
            <div className="records-empty card">
              <p className="records-empty__title">아직 진행 중인 기록이 없어요</p>
              <p className="muted text-sm">아래 ＋ 만들기에서 첫 기록을 시작해 보세요.</p>
            </div>
          );
        }
        // 맨 위 한 개는 크게, 나머지는 간략형
        const [first, ...rest] = items;
        return (
          <>
            <TodoBox todos={todos} />
            <FeaturedCard project={first} />
            {rest.length > 0 && (
              <div className="row-stack">
                {rest.map((p) => (
                  <CompactCard key={p.id} project={p} />
                ))}
              </div>
            )}
          </>
        );
      }}
    </QueryState>
  );
}
