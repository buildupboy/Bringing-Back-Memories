// 내 기록 — 진행 중 목록 · 주문 추적 · 지금 해야 할 일 · 원본 인수 확인서 (노션 N-01 · N-02 · N-05)
import { IN_PROGRESS_STATUSES, SHELF_STATUSES } from '../constants/records.js';
import * as intakeRecordRepository from '../repositories/intakeRecord.repository.js';
import * as historyRepository from '../repositories/projectStatusHistory.repository.js';
import * as projectRepository from '../repositories/project.repository.js';
import * as proofRepository from '../repositories/proof.repository.js';
import * as proofRevisionRepository from '../repositories/proofRevision.repository.js';
import { AppError } from '../utils/AppError.js';
import { oneOf } from '../utils/validate.js';
import { syncTimedTransitions } from './proof.service.js';
import { buildTodos, getOwnedProject, proofNumbers, toProjectSummary } from './projectTimeline.js';

async function proofInfoFor(project) {
  const proof = await proofRepository.findLatestByProject(project.id);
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
  const proof = await proofRepository.findLatestByProject(project.id);
  return {
    ...summary,
    proof: proof ? { status: proof.status, version: proof.version } : null,
    hasIntakeRecord: project.intake_method === 'pickup',
    // 하단 버튼: 배송 조회는 배송이 시작된 뒤에만 의미가 있다
    canTrackShipping: ['shipping', 'completed'].includes(summary.status),
    hasReceipt: Boolean(project.order_no),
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
