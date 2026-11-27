// 시안 확인 · 승인 · 수정 요청 (노션 N-03 · N-04, 4. › 수정 잠금 시점)
//
//   상태          수정 요청          전환 조건
//   확인 대기     가능 (2회 무료)    운영자가 시안 업로드
//   수정 작업 중  잠김              고객이 수정 요청 → 재작업 후 다시 확인 대기
//   확정          1시간 안 취소만    고객이 확정, 또는 7일 무응답 후 D+10 자동 확정
//   인쇄 중       불가              확정 +1시간 경과 → 인쇄 발주
//
// 시간이 지나서 바뀌는 전환(재알림 기록 · 자동 확정 · 인쇄 발주)은 스케줄러 대신
// 프로젝트를 읽을 때마다 syncTimedTransitions 로 따라잡는다. (TODO: 운영에서는 cron / Edge Function)
import { PROOF_RULES, REVISION_CHIPS } from '../constants/records.js';
import * as projectRepository from '../repositories/project.repository.js';
import * as proofRepository from '../repositories/proof.repository.js';
import * as proofRevisionRepository from '../repositories/proofRevision.repository.js';
import { AppError } from '../utils/AppError.js';
import { DAY_MS, addDays, addMinutes, daysUntil } from '../utils/dates.js';
import { intArray, str } from '../utils/validate.js';
import {
  completeStep,
  delayRemainingSteps,
  getOwnedProject,
  proofNumbers,
  reopenStep,
  updateStep,
} from './projectTimeline.js';

export async function syncTimedTransitions(project, now = Date.now()) {
  if (!['awaiting_approval', 'confirmed'].includes(project.status)) return project;
  const proof = await proofRepository.findLatestByProject(project.id);
  if (!proof) return project;

  if (project.status === 'awaiting_approval' && proof.status === 'awaiting') {
    const arrived = new Date(proof.arrived_at).getTime();

    // D+3 · D+6 재알림, D+7 「3일 뒤 자동 확정됩니다」 예고 — 발송 기록을 남긴다
    // TODO(알림): 실제 푸시/알림톡 발송. 지금은 기록만 남긴다 (알림 재발송 자동화는 MVP 제외).
    const reminders = [...(proof.reminders ?? [])];
    for (const day of PROOF_RULES.REMINDER_DAYS) {
      const due = arrived + day * DAY_MS;
      if (now >= due && !reminders.some((r) => r.day === day)) {
        reminders.push({ day, kind: day === 7 ? 'auto_confirm_notice' : 'reminder', sent_at: new Date(due).toISOString() });
      }
    }
    if (reminders.length !== (proof.reminders ?? []).length) {
      await proofRepository.update(proof.id, { reminders });
    }

    // D+10 자동 확정 — 알림을 최소 3번 보낸 기록이 있어야 한다
    const autoAt = arrived + PROOF_RULES.AUTO_CONFIRM_DAYS * DAY_MS;
    if (now >= autoAt && reminders.length >= PROOF_RULES.REMINDER_DAYS.length) {
      const confirmedAt = new Date(autoAt).toISOString();
      await proofRepository.update(proof.id, { status: 'confirmed', confirmed_at: confirmedAt, confirmed_by: 'auto' });
      await projectRepository.update(project.id, { status: 'confirmed' });
      await completeStep(project.id, 'proof', confirmedAt);
      return syncTimedTransitions(await projectRepository.findById(project.id), now);
    }
    return project;
  }

  // 확정 + 1시간 → 인쇄 발주. 이후엔 수정도 취소도 불가.
  if (project.status === 'confirmed' && proof.status === 'confirmed') {
    const printAt = new Date(addMinutes(proof.confirmed_at, PROOF_RULES.CANCEL_WINDOW_MINUTES)).getTime();
    if (now >= printAt) {
      await proofRepository.update(proof.id, { status: 'printing', printing_at: new Date(printAt).toISOString() });
      return projectRepository.update(project.id, { status: 'printing' });
    }
  }
  return project;
}

function toProofView(project, proof, revisions, now = Date.now()) {
  const numbers = proofNumbers(proof, revisions.length);
  const cancelDeadline =
    proof.status === 'confirmed' && proof.confirmed_at
      ? addMinutes(proof.confirmed_at, PROOF_RULES.CANCEL_WINDOW_MINUTES)
      : null;
  const awaiting = project.status === 'awaiting_approval' && proof.status === 'awaiting';
  return {
    projectId: project.id,
    projectTitle: project.title,
    status: proof.status, // awaiting | revising | confirmed | printing
    version: proof.version,
    pageCount: proof.page_count,
    pages: proof.pages,
    arrivedAt: proof.arrived_at,
    ...numbers,
    dday: daysUntil(numbers.dueAt),
    freeRevisions: PROOF_RULES.FREE_REVISIONS,
    extraFee: PROOF_RULES.REVISION_EXTRA_FEE,
    confirmedAt: proof.confirmed_at,
    confirmedBy: proof.confirmed_by,
    cancelDeadline,
    // 버튼 노출 규칙 — 프론트는 이 값만 보고 그린다
    canApprove: awaiting,
    canRevise: awaiting, // N-04 는 확인 대기 상태에서만 열린다
    canCancelApproval: Boolean(cancelDeadline) && now < new Date(cancelDeadline).getTime(),
    readOnly: !awaiting,
    reminders: proof.reminders ?? [],
    revisions: revisions.map((r) => ({
      id: r.id,
      version: r.proof_version,
      pages: r.pages,
      chips: r.chips,
      message: r.message,
      fee: r.fee,
      createdAt: r.created_at,
    })),
    chips: REVISION_CHIPS,
  };
}

async function loadProofContext(userId, projectId) {
  let project = await getOwnedProject(userId, projectId);
  project = await syncTimedTransitions(project);
  const proof = await proofRepository.findLatestByProject(project.id);
  if (!proof) throw new AppError(404, 'PROOF_NOT_FOUND', '아직 도착한 시안이 없어요.');
  const revisions = await proofRevisionRepository.findAllByProject(project.id);
  return { project, proof, revisions };
}

export async function getProof(userId, projectId) {
  const { project, proof, revisions } = await loadProofContext(userId, projectId);
  return toProofView(project, proof, revisions);
}

// 이대로 확정 — 되돌릴 수 없다는 경고는 프론트가 한 번 띄운다. 1시간 안에는 취소 가능.
export async function approve(userId, projectId) {
  const { project, proof } = await loadProofContext(userId, projectId);
  if (project.status !== 'awaiting_approval' || proof.status !== 'awaiting') {
    throw new AppError(409, 'PROOF_NOT_AWAITING', '지금은 확정할 수 있는 시안이 없어요.');
  }
  const now = new Date().toISOString();
  await proofRepository.update(proof.id, { status: 'confirmed', confirmed_at: now, confirmed_by: 'customer' });
  await projectRepository.update(project.id, { status: 'confirmed' });
  await completeStep(project.id, 'proof', now);
  return getProof(userId, projectId);
}

// 확정 버튼 오조작 복구 — 1시간 안이면 확인 대기로 되돌린다
export async function cancelApproval(userId, projectId) {
  const { project, proof } = await loadProofContext(userId, projectId);
  if (proof.status !== 'confirmed' || project.status !== 'confirmed') {
    throw new AppError(409, 'PROOF_ALREADY_PRINTING', '이미 인쇄가 시작됐어요. 문의하기로 알려주세요.');
  }
  const deadline = addMinutes(proof.confirmed_at, PROOF_RULES.CANCEL_WINDOW_MINUTES);
  if (Date.now() >= new Date(deadline).getTime()) {
    throw new AppError(409, 'CANCEL_WINDOW_PASSED', '확정 후 1시간이 지나 취소할 수 없어요. 문의하기로 알려주세요.');
  }
  await proofRepository.update(proof.id, { status: 'awaiting', confirmed_at: null, confirmed_by: null });
  await projectRepository.update(project.id, { status: 'awaiting_approval' });
  await reopenStep(project.id, 'proof');
  return getProof(userId, projectId);
}

// 수정 요청 (N-04)
export async function requestRevision(userId, projectId, body = {}) {
  const { project, proof, revisions } = await loadProofContext(userId, projectId);
  if (project.status !== 'awaiting_approval' || proof.status !== 'awaiting') {
    // 인쇄가 시작되면 수정 요청 버튼 자체가 사라지고 문의하기로 바뀐다
    throw new AppError(409, 'PROOF_LOCKED', '지금은 수정 요청을 받을 수 없어요. 문의하기로 알려주세요.');
  }

  const pages = intArray(body.pages, '고칠 쪽', { min: 1, max: proof.page_count });
  if (pages.length === 0) throw new AppError(400, 'INVALID_INPUT', '고칠 쪽을 한 곳 이상 골라주세요.');
  const chips = Array.isArray(body.chips) ? body.chips.filter((c) => REVISION_CHIPS.includes(c)) : [];
  const message = str(body.message, '요청 내용', { max: 500, optional: chips.length > 0 });

  // 무료 2회를 넘기면 추가 비용 안내 후 진행 여부를 묻는다
  const isPaid = revisions.length >= PROOF_RULES.FREE_REVISIONS;
  if (isPaid && body.acceptExtraFee !== true) {
    throw new AppError(
      402,
      'REVISION_FEE_REQUIRED',
      `무료 수정 ${PROOF_RULES.FREE_REVISIONS}회를 모두 쓰셨어요. 추가 수정은 ${PROOF_RULES.REVISION_EXTRA_FEE.toLocaleString('ko-KR')}원이 들어요.`,
    );
  }

  await proofRevisionRepository.insert({
    project_id: project.id,
    proof_id: proof.id,
    proof_version: proof.version,
    pages,
    chips,
    message,
    fee: isPaid ? PROOF_RULES.REVISION_EXTRA_FEE : 0,
  });
  await proofRepository.update(proof.id, { status: 'revising' });
  await projectRepository.update(project.id, { status: 'revising' });
  await updateStep(project.id, 'proof', { detail: '수정 작업 중 · 운영자가 다시 만들고 있어요', due_at: null });
  await delayRemainingSteps(project, PROOF_RULES.REVISION_DELAY_DAYS); // 예상 도착일 재계산
  return getProof(userId, projectId);
}

// [시연 전용] 운영자 재작업 완료 → 새 버전 시안 도착. 운영자 화면이 생기면 그쪽으로 옮긴다.
export async function demoRedeliver(userId, projectId) {
  const { project, proof } = await loadProofContext(userId, projectId);
  if (project.status !== 'revising') {
    throw new AppError(409, 'PROOF_NOT_REVISING', '수정 작업 중인 시안이 아니에요.');
  }
  const now = new Date().toISOString();
  await proofRepository.insert({
    project_id: project.id,
    version: proof.version + 1,
    page_count: proof.page_count,
    pages: proof.pages,
    arrived_at: now,
    status: 'awaiting',
    confirmed_at: null,
    confirmed_by: null,
    reminders: [],
  });
  await projectRepository.update(project.id, { status: 'awaiting_approval' });
  await updateStep(project.id, 'proof', {
    detail: `수정한 ${proof.page_count}쪽 시안이 도착했어요`,
    due_at: addDays(now, PROOF_RULES.RESPONSE_DAYS),
  });
  return getProof(userId, projectId);
}
