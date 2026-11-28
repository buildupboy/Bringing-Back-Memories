// 1:1 문의 (노션 Y-07) — 문의 남기기 · 내 문의 목록 · 답변 보기
//   주문 · 프로젝트를 고르면 내 것인지 서버가 확인한다 (남의 주문 번호로 문의를 남길 수 없다).
//   답변은 운영자가 단다. 운영자 화면이 없어서 개발 서버에서만 「시연: 답변 받기」를 둔다.
import { INQUIRY_RULES, INQUIRY_STATUS, INQUIRY_STATUS_LABEL, INQUIRY_TYPES } from '../constants/support.js';
import * as inquiryRepository from '../repositories/inquiry.repository.js';
import * as orderRepository from '../repositories/order.repository.js';
import * as userAccountRepository from '../repositories/userAccount.repository.js';
import { AppError } from '../utils/AppError.js';
import { createLimiter } from '../utils/rateLimit.js';
import { oneOf, str } from '../utils/validate.js';
import { getOwnedProject } from './projectTimeline.js';

const limiter = createLimiter({
  windowMs: INQUIRY_RULES.RATE_LIMIT.WINDOW_MS,
  max: INQUIRY_RULES.RATE_LIMIT.MAX,
  code: 'TOO_MANY_INQUIRIES',
  message: '문의를 너무 많이 남겼어요. 잠시 뒤 다시 시도해 주세요.',
});

function toInquiry(row) {
  return {
    id: row.id,
    type: row.type,
    typeLabel: INQUIRY_TYPES[row.type],
    title: row.title,
    content: row.content,
    status: row.status,
    statusLabel: INQUIRY_STATUS_LABEL[row.status],
    order: row.order_id ? { id: row.order_id, orderNo: row.order_no, title: row.order_title } : null,
    project: row.project_id ? { id: row.project_id, title: row.project_title } : null,
    answer: row.answer ?? null,
    answeredAt: row.answered_at ?? null,
    createdAt: row.created_at,
  };
}

async function getOwned(userId, id) {
  const row = await inquiryRepository.findById(id);
  if (!row || row.user_id !== userId) throw new AppError(404, 'INQUIRY_NOT_FOUND', '문의를 찾을 수 없어요.');
  return row;
}

// GET /my/inquiries
export async function listInquiries(user) {
  return (await inquiryRepository.findAllByUser(user.id)).map(toInquiry);
}

// GET /my/inquiries/:id
export async function getInquiry(user, id) {
  return toInquiry(await getOwned(user.id, id));
}

// POST /my/inquiries { type, title, content, orderId?, projectId? }
export async function createInquiry(user, body = {}) {
  const type = oneOf(body.type, '문의 유형', Object.keys(INQUIRY_TYPES));
  const title = str(body.title, '제목', { max: INQUIRY_RULES.TITLE_MAX });
  const content = str(body.content, '문의 내용', { max: INQUIRY_RULES.CONTENT_MAX });
  if (content.length < INQUIRY_RULES.CONTENT_MIN) {
    throw new AppError(400, 'INVALID_INPUT', `문의 내용을 ${INQUIRY_RULES.CONTENT_MIN}자 이상 적어 주세요.`);
  }

  let order = null;
  if (body.orderId) {
    order = await orderRepository.findById(String(body.orderId));
    if (!order || order.user_id !== user.id) throw new AppError(404, 'ORDER_NOT_FOUND', '주문을 찾을 수 없어요.');
  }
  const projectId = body.projectId ?? order?.project_id ?? null;
  const project = projectId ? await getOwnedProject(user.id, String(projectId)) : null;

  limiter.hit(user.id); // 검증을 통과한 문의만 센다
  await userAccountRepository.ensureRow({ id: user.id, email: user.email }); // inquiries.user_id → users(id)
  const row = await inquiryRepository.insert({
    user_id: user.id,
    type,
    title,
    content,
    order_id: order?.id ?? null,
    order_no: order?.order_no ?? null,
    order_title: order ? (order.items?.[0]?.title ?? order.title) : null,
    project_id: project?.id ?? null,
    project_title: project?.title ?? null,
    contact_email: user.email ?? null, // 답변 알림 (TODO: 메일 · 알림톡 발송)
    status: INQUIRY_STATUS.WAITING,
    answer: null,
    answered_at: null,
  });
  return toInquiry(row);
}

// [시연 전용] POST /my/inquiries/:id/_demo/answer — 운영자 답변 대신
export async function demoAnswer(user, id) {
  const row = await getOwned(user.id, id);
  if (row.status === INQUIRY_STATUS.ANSWERED) return toInquiry(row);
  const answer = [
    '안녕하세요, RE 고객센터예요.',
    `「${row.title}」 문의 잘 받았어요.${row.order_no ? ` 주문 ${row.order_no} 건을 확인했어요.` : ''}`,
    '담당자가 내용을 확인하고 진행 상황을 내 기록에 바로 반영해 드릴게요. 더 궁금한 점이 있으면 언제든 다시 문의해 주세요.',
    '(시연용 자동 답변이에요)',
  ].join('\n');
  return toInquiry(
    await inquiryRepository.update(row.id, {
      status: INQUIRY_STATUS.ANSWERED,
      answer,
      answered_at: new Date().toISOString(),
    }),
  );
}
