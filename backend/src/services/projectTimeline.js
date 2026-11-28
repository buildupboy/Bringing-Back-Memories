// 내 기록 서비스들이 같이 쓰는 헬퍼: 프로젝트 소유 확인, 단계(타임라인) 이동, 화면용 모양 만들기.
// service 계층이다 — repository 만 부르고, req/res 는 모른다.
import {
  INTAKE_LABEL,
  PRODUCT_LABEL,
  PROOF_RULES,
  STATUS_LABEL,
} from '../constants/records.js';
import * as historyRepository from '../repositories/projectStatusHistory.repository.js';
import * as projectRepository from '../repositories/project.repository.js';
import { AppError } from '../utils/AppError.js';
import { DAY_MS, daysUntil } from '../utils/dates.js';

// 내 프로젝트만. 남의 프로젝트는 존재 여부도 알려주지 않는다 (404).
export async function getOwnedProject(userId, projectId) {
  const project = await projectRepository.findById(projectId);
  if (!project || project.owner_id !== userId) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', '프로젝트를 찾을 수 없습니다.');
  }
  return project;
}

// 진행 중인 단계에 붙는 큰 글씨 한 줄 (N-01 카드 · N-02 상단)
const STEP_HEADLINE = {
  received: '접수했어요',
  original_arrived: '원본이 도착했어요',
  scan: '사진을 600dpi로 스캔하고 있어요',
  ai_restore: 'AI가 사진을 복원하고 있어요',
  expert_review: '전문가가 사진을 다듬고 있어요',
  proof: '시안을 확인해 주세요',
  print_ship: '인쇄하고 있어요',
  print: '인쇄하고 있어요',
  ship: '배송하고 있어요',
  measure_check: '계량을 확인해 주세요',
  edit: '편집하고 있어요',
  ai_cleanup: 'AI가 편지를 정리하고 있어요',
  content: '콘텐츠를 확인하고 있어요',
  make: '키링을 만들고 있어요',
  file_review: '인쇄 파일을 검수하고 있어요',
  binding: '제본하고 있어요',
};

const STATUS_HEADLINE = {
  collecting: '가족과 함께 사진을 모으고 있어요',
  revising: '요청하신 내용으로 다시 만들고 있어요',
  confirmed: '확정했어요 · 곧 인쇄를 시작해요',
  printing: '인쇄하고 있어요',
  shipping: '배송하고 있어요',
  completed: '완성됐어요',
};

export const toStep = (row) => ({
  key: row.key,
  label: row.label,
  state: row.state,
  occurredAt: row.occurred_at,
  expectedAt: row.expected_at,
  detail: row.detail,
  progressText: row.progress_text,
  needsCustomer: row.needs_customer,
  action: row.action,
  dueAt: row.due_at,
});

// 「지금 해야 할 일」: 고객이 응답하지 않으면 다음 단계로 못 넘어가는 항목만.
//   - 시안 확인: 프로젝트가 '확인 대기' 상태일 때만 (노션 4. › 확인 대기는 고객이 움직여야 풀리는 유일한 상태)
//   - 그 밖에 needs_customer 단계가 진행 중이면 (예: 레시피 계량 확인)
export function buildTodos(project, steps, proofInfo) {
  const current = steps.find((s) => s.state === 'current');
  if (!current?.needs_customer) return [];
  if (current.action === 'proof') {
    if (project.status !== 'awaiting_approval' || !proofInfo) return [];
    return [
      {
        type: 'proof',
        projectId: project.id,
        projectTitle: project.title,
        title: '시안 승인',
        description: `${proofInfo.pageCount}쪽 시안이 도착했어요 · 수정 ${proofInfo.remainingFree}회 남음`,
        dueAt: proofInfo.dueAt,
        dday: daysUntil(proofInfo.dueAt),
      },
    ];
  }
  return [
    {
      type: current.action ?? 'other',
      projectId: project.id,
      projectTitle: project.title,
      title: current.label,
      description: current.detail ?? '확인이 필요해요',
      dueAt: current.due_at,
      dday: current.due_at ? daysUntil(current.due_at) : null,
    },
  ];
}

export function toProjectSummary(project, steps, todos = []) {
  const done = steps.filter((s) => s.state === 'done').length;
  const current = steps.find((s) => s.state === 'current');
  return {
    id: project.id,
    title: project.title,
    productType: project.product_type,
    productLabel: PRODUCT_LABEL[project.product_type],
    intakeMethod: project.intake_method,
    intakeLabel: INTAKE_LABEL[project.intake_method],
    status: project.status,
    statusLabel: STATUS_LABEL[project.status],
    orderNo: project.order_no,
    orderId: project.order_id ?? null, // 영수증 (MY › 주문 내역)
    thumbTone: project.thumb_tone ?? 0,
    expectedArrivalAt: project.expected_arrival_at ?? null,
    createdAt: project.created_at,
    updatedAt: project.updated_at,
    progress: { done, total: steps.length },
    headline:
      // 인쇄 · 배송 중에는 지금 단계(제본 등)를 더 자세히 보여준다
      ((['printing', 'shipping'].includes(project.status) && current && STEP_HEADLINE[current.key]) || null) ??
      STATUS_HEADLINE[project.status] ??
      current?.headline ??
      STEP_HEADLINE[current?.key] ??
      (current ? `${current.label} 중이에요` : '준비 중이에요'),
    currentStep: current ? toStep(current) : null,
    steps: steps.map(toStep),
    todos,
  };
}

// ── 단계 이동 ────────────────────────────────────────────────
// key 단계를 완료로 만들고 다음 단계를 진행 중으로.
export async function completeStep(projectId, key, now = new Date().toISOString()) {
  const steps = await historyRepository.findAllByProject(projectId);
  const index = steps.findIndex((s) => s.key === key);
  if (index < 0) return;
  await historyRepository.update(steps[index].id, {
    state: 'done',
    occurred_at: now,
    expected_at: null,
    due_at: null,
  });
  const next = steps[index + 1];
  if (next) await historyRepository.update(next.id, { state: 'current' });
}

// key 단계를 다시 진행 중으로 되돌린다 (이후 단계는 대기로). 확정 1시간 안 취소에서 쓴다.
export async function reopenStep(projectId, key) {
  const steps = await historyRepository.findAllByProject(projectId);
  const index = steps.findIndex((s) => s.key === key);
  if (index < 0) return;
  for (const [i, step] of steps.entries()) {
    if (i < index) continue;
    await historyRepository.update(step.id, {
      state: i === index ? 'current' : 'pending',
      occurred_at: null,
    });
  }
}

export async function updateStep(projectId, key, patch) {
  const steps = await historyRepository.findAllByProject(projectId);
  const step = steps.find((s) => s.key === key);
  if (step) await historyRepository.update(step.id, patch);
}

// 남은 단계들의 예상일을 days 만큼 미룬다 → 예상 도착일 재계산 (수정 요청 시)
export async function delayRemainingSteps(project, days) {
  const steps = await historyRepository.findAllByProject(project.id);
  for (const step of steps) {
    if (step.state === 'done' || !step.expected_at) continue;
    await historyRepository.update(step.id, {
      expected_at: new Date(new Date(step.expected_at).getTime() + days * DAY_MS).toISOString(),
    });
  }
  if (project.expected_arrival_at) {
    await projectRepository.update(project.id, {
      expected_arrival_at: new Date(
        new Date(project.expected_arrival_at).getTime() + days * DAY_MS,
      ).toISOString(),
    });
  }
}

// 시안 화면에 필요한 숫자 (N-01 할 일 설명 · N-03 상단)
export function proofNumbers(proof, revisionsUsed) {
  const arrived = new Date(proof.arrived_at).getTime();
  const dueAt = new Date(arrived + PROOF_RULES.RESPONSE_DAYS * DAY_MS).toISOString();
  return {
    pageCount: proof.page_count,
    dueAt,
    autoConfirmAt: new Date(arrived + PROOF_RULES.AUTO_CONFIRM_DAYS * DAY_MS).toISOString(),
    revisionsUsed,
    remainingFree: Math.max(0, PROOF_RULES.FREE_REVISIONS - revisionsUsed),
  };
}
