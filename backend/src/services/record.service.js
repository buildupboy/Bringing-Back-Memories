// 내 기록 — 진행 중 목록 · 주문 추적 · 지금 해야 할 일 · 원본 인수 확인서 (노션 N-01 · N-02 · N-05)
import { IN_PROGRESS_STATUSES, PROOF_RULES, SHELF_STATUSES } from '../constants/records.js';
import * as intakeRecordRepository from '../repositories/intakeRecord.repository.js';
import * as historyRepository from '../repositories/projectStatusHistory.repository.js';
import * as projectRepository from '../repositories/project.repository.js';
import * as proofRevisionRepository from '../repositories/proofRevision.repository.js';
import { AppError } from '../utils/AppError.js';
import { oneOf } from '../utils/validate.js';
import { addDays } from '../utils/dates.js';
import { notify } from './notification.service.js';
import { deliverProof, ensureProof, syncTimedTransitions } from './proof.service.js';
import { buildTodos, completeStep, getOwnedProject, proofNumbers, toProjectSummary, updateStep } from './projectTimeline.js';

async function proofInfoFor(project) {
  const proof = await ensureProof(project);
  if (!proof) return null;
  const revisions = await proofRevisionRepository.findAllByProject(project.id);
  return proofNumbers(proof, revisions.length);
}

async function summarize(project) {
  const synced = await syncTimedTransitions(project);
  const steps = await historyRepository.findAllByProject(synced.id);
  const todos = buildTodos(synced, steps, await proofInfoFor(synced));
  return toProjectSummary(synced, steps, todos);
}

// 카드 정렬: 할 일 있는 것 → 제작이 움직이는 것 → 준비 중(작성·수집) → 최근 순
const ACTIVE_RANK = { draft: 2, collecting: 2 };
function compareCards(a, b) {
  const todoA = a.todos.length > 0 ? 0 : 1;
  const todoB = b.todos.length > 0 ? 0 : 1;
  if (todoA !== todoB) return todoA - todoB;
  const rankA = ACTIVE_RANK[a.status] ?? 1;
  const rankB = ACTIVE_RANK[b.status] ?? 1;
  if (rankA !== rankB) return rankA - rankB;
  return b.updatedAt.localeCompare(a.updatedAt);
}

// GET /projects?scope=in_progress|shelf|all
//   홈의 「이어서 하기」 · 「진행 중 주문 요약」도 이 API 를 그대로 쓴다 (노션 7. › 별도 API 만들지 않기)
export async function listProjects(userId, query = {}) {
  const scope = oneOf(query.scope ?? 'in_progress', 'scope', ['in_progress', 'shelf', 'all']);
  const all = await projectRepository.findAllByOwner(userId);
  const visible = all.filter((p) => p.status !== 'cancelled');
  const summaries = await Promise.all(visible.map(summarize));

  const inProgress = summaries.filter((p) => IN_PROGRESS_STATUSES.includes(p.status)).sort(compareCards);
  const shelf = summaries
    .filter((p) => SHELF_STATUSES.includes(p.status))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const items = scope === 'in_progress' ? inProgress : scope === 'shelf' ? shelf : [...inProgress, ...shelf];
  return {
    items,
    // 기한이 가까운 것부터
    todos: inProgress.flatMap((p) => p.todos).sort((a, b) => (a.dday ?? Infinity) - (b.dday ?? Infinity)),
    counts: { inProgress: inProgress.length, shelf: shelf.length },
  };
}

// GET /projects/:id — 프로젝트 상세 + 단계 이력 (N-02)
export async function getProject(userId, projectId) {
  const project = await getOwnedProject(userId, projectId);
  const summary = await summarize(project);
  const proof = await ensureProof(project);
  return {
    ...summary,
    proof: proof ? { status: proof.status, version: proof.version } : null,
    hasIntakeRecord: project.intake_method === 'pickup',
    // 하단 버튼: 배송 조회는 배송이 시작된 뒤에만 의미가 있다
    canTrackShipping: ['shipping', 'completed'].includes(summary.status),
    hasReceipt: Boolean(project.order_id),
  };
}

// GET /projects/:id/todos
export async function getTodos(userId, projectId) {
  const project = await getOwnedProject(userId, projectId);
  return (await summarize(project)).todos;
}

// GET /projects/:id/intake — 원본 인수 확인서 (N-05, 원본 수거형만)
export async function getIntake(userId, projectId) {
  const project = await getOwnedProject(userId, projectId);
  const record = await intakeRecordRepository.findByProject(project.id);
  if (!record) {
    throw new AppError(404, 'INTAKE_NOT_FOUND', '원본 수거형 주문에만 인수 확인서가 있어요.');
  }
  return {
    projectId: project.id,
    projectTitle: project.title,
    orderNo: project.order_no,
    kitBarcode: record.kit_barcode,
    sentCount: record.sent_count,
    receivedCount: record.received_count,
    // 보낸 장수와 도착 장수가 다르면 작업을 시작하지 않고 먼저 연락한다
    countMismatch: record.sent_count !== record.received_count,
    arrivedAt: record.arrived_at,
    arrivalPhotoTone: record.arrival_photo_tone,
    storageLocation: record.storage_location,
    handler: record.handler,
    conditionLogs: record.condition_logs,
    returnCarrier: record.return_carrier,
    returnTrackingNo: record.return_tracking_no,
    returnExpectedAt: record.return_expected_at,
    returnWithProduct: true, // 반환은 완성품과 같은 상자로
  };
}

// ── [시연 전용] 제작 단계 진행 ────────────────────────────────
// 운영자 화면이 없어서, 시연할 때 「다음 단계로」를 눌러 제작을 진행시킨다. 운영(isProd)에서는 라우트가 없다.
//   고객이 해야 하는 단계(시안 확인 · 계량 확인)는 넘기지 않는다 — 그 화면에서 직접 해야 한다.
//   시안 확인 단계가 되면 고객이 만든 내용으로 시안이 도착한다 (proof.service deliverProof).
const STATUS_WHEN_STEP_STARTS = { print: 'printing', print_ship: 'printing', make: 'printing', binding: 'printing', ship: 'shipping' };

export async function demoAdvance(userId, projectId) {
  const project = await getOwnedProject(userId, projectId);
  const steps = await historyRepository.findAllByProject(project.id);
  const index = steps.findIndex((s) => s.state === 'current');
  if (index < 0) throw new AppError(409, 'NO_CURRENT_STEP', '진행 중인 단계가 없어요.');
  const current = steps[index];
  if (current.needs_customer) {
    throw new AppError(409, 'CUSTOMER_STEP', `「${current.label}」은 고객이 직접 해야 넘어가요.`);
  }
  const now = new Date().toISOString();
  await completeStep(project.id, current.key, now);
  const next = steps[index + 1];
  if (!next) {
    await projectRepository.update(project.id, { status: 'completed', completed_at: now });
  } else if (next.key === 'proof') {
    const proof = await deliverProof(project, now);
    await projectRepository.update(project.id, { status: 'awaiting_approval' });
    await updateStep(project.id, 'proof', {
      detail: `${project.product_type === 'photo-album' ? 'AI 복원 · 전문가 검수를 마친 ' : ''}${proof.page_count}쪽 시안이 도착했어요`,
      due_at: addDays(now, PROOF_RULES.RESPONSE_DAYS),
    });
  } else if (STATUS_WHEN_STEP_STARTS[next.key]) {
    await projectRepository.update(project.id, { status: STATUS_WHEN_STEP_STARTS[next.key] });
  }
  await notify(userId, stepNotice(project, next));
  return getProject(userId, projectId);
}

// 단계가 넘어갈 때 알림함에 남길 문구 (홈 알림함 H-09)
function stepNotice(project, next) {
  const base = { targetScreen: 'record', targetId: project.id };
  const name = `「${project.title}」`;
  if (!next) return { ...base, event: 'completed', title: `${name} 제작이 모두 끝났어요`, body: '책장에서 다시 볼 수 있어요.' };
  if (next.key === 'proof') return { ...base, event: 'proof_arrived', title: `${name} 시안이 도착했어요`, body: '시안을 확인하고 확정해 주세요.' };
  if (STATUS_WHEN_STEP_STARTS[next.key] === 'shipping') return { ...base, event: 'shipped', title: `${name} 배송을 시작했어요`, body: '도착하면 다시 알려 드릴게요.' };
  return { ...base, event: 'step_started', title: `${name} ${next.label} 단계를 시작했어요`, body: '내 기록에서 진행 상황을 볼 수 있어요.' };
}

// POST /projects/:projectId/measure-check/complete
//   레시피 파트 R-06 계량 확인 시트에서 계량을 모두 승인하면 부른다 → 「계량 확인」 단계 완료, 다음 단계(편집 · 디자인) 진행
//   계량 승인 내용 자체는 레시피 파트가 저장한다. 내 기록은 단계만 넘긴다.
export async function completeMeasureCheck(userId, projectId) {
  const project = await getOwnedProject(userId, projectId);
  const steps = await historyRepository.findAllByProject(project.id);
  const step = steps.find((s) => s.action === 'recipe_measure');
  if (!step) throw new AppError(404, 'STEP_NOT_FOUND', '계량 확인 단계가 없는 책이에요.');
  if (step.state === 'done') return getProject(userId, projectId); // 이미 끝났으면 그대로 (두 번 눌러도 괜찮게)
  if (step.state !== 'current') {
    throw new AppError(409, 'STEP_NOT_CURRENT', '아직 계량을 확인할 차례가 아니에요.');
  }
  await completeStep(project.id, step.key, new Date().toISOString());
  return getProject(userId, projectId);
}
