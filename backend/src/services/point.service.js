// 지갑 · 적립금 (Y-11) — 원 단위 실금액만. 포인트 · 등급제 없음.
//   잔액 · 소멸 예정 금액은 원장(point_ledger)에서 서버가 계산한다.
//   소멸은 스케줄러 대신 조회할 때 따라잡는다 (TODO: 운영에서는 매일 cron)
import { POINT_RULES } from '../constants/wallet.js';
import * as pointLedgerRepository from '../repositories/pointLedger.repository.js';
import * as walletSettingRepository from '../repositories/walletSetting.repository.js';
import { AppError } from '../utils/AppError.js';
import { addDays, daysUntil } from '../utils/dates.js';
import { bool } from '../utils/validate.js';

// 기한이 지난 적립분을 소멸 처리한다
async function syncExpired(userId, now = Date.now()) {
  const rows = await pointLedgerRepository.findAllByUser(userId);
  for (const lot of rows) {
    if (lot.type !== 'earn' || lot.remaining <= 0) continue;
    if (new Date(lot.expires_at).getTime() > now) continue;
    await pointLedgerRepository.insert({
      user_id: userId,
      type: 'expire',
      amount: lot.remaining,
      reason: '기간이 지나 소멸',
      source_label: lot.reason,
      created_at: lot.expires_at,
    });
    await pointLedgerRepository.update(lot.id, { remaining: 0 });
  }
  return pointLedgerRepository.findAllByUser(userId);
}

// GET /me/points → { balance, expiringAmount, expiringAt, ... }
export async function getPoints(userId) {
  const rows = await syncExpired(userId);
  const lots = rows
    .filter((r) => r.type === 'earn' && r.remaining > 0)
    .sort((a, b) => a.expires_at.localeCompare(b.expires_at));
  const balance = lots.reduce((sum, r) => sum + r.remaining, 0);

  // 가장 먼저 소멸되는 날짜와 그날 소멸될 금액
  const next = lots[0] ?? null;
  const expiringAt = next?.expires_at ?? null;
  const expiringAmount = next
    ? lots.filter((r) => daysUntil(r.expires_at) === daysUntil(next.expires_at)).reduce((s, r) => s + r.remaining, 0)
    : 0;

  const setting = await walletSettingRepository.findByUser(userId);
  return {
    balance,
    expiringAmount,
    expiringAt,
    expiringInDays: expiringAt ? daysUntil(expiringAt) : null,
    notifyBeforeExpiry: setting.point_expiry_notice,
    noticeDaysBefore: POINT_RULES.NOTICE_DAYS_BEFORE,
    expireDays: POINT_RULES.EXPIRE_DAYS,
    earnRules: POINT_RULES.EARN, // 「이렇게 모여요」 — 적립 사유가 곧 우리가 원하는 행동
  };
}

// PATCH /me/points { notifyBeforeExpiry } — 소멸 30일 전 알림 (기본 켜짐)
export async function updatePointSettings(userId, body = {}) {
  const setting = await walletSettingRepository.findByUser(userId);
  await walletSettingRepository.update(setting.id, {
    point_expiry_notice: bool(body.notifyBeforeExpiry, '소멸 알림'),
  });
  return getPoints(userId);
}

// 커서: 마지막 항목의 "created_at|id" 를 base64url 로
const encodeCursor = (row) => Buffer.from(`${row.created_at}|${row.id}`).toString('base64url');
function decodeCursor(cursor) {
  try {
    const [createdAt, id] = Buffer.from(String(cursor), 'base64url').toString('utf8').split('|');
    if (!createdAt || !id || Number.isNaN(new Date(createdAt).getTime())) throw new Error('bad');
    return { createdAt, id };
  } catch {
    throw new AppError(400, 'INVALID_CURSOR', '목록 위치 정보가 올바르지 않아요.');
  }
}

const newestFirst = (a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id);

// GET /me/points/history?cursor= → { items, nextCursor }
export async function getPointHistory(userId, query = {}) {
  const rows = (await syncExpired(userId)).sort(newestFirst);
  let start = 0;
  if (query.cursor) {
    const { createdAt, id } = decodeCursor(query.cursor);
    start = rows.findIndex((r) => newestFirst(r, { created_at: createdAt, id }) > 0);
    if (start < 0) start = rows.length;
  }
  const page = rows.slice(start, start + POINT_RULES.HISTORY_PAGE_SIZE);
  const hasMore = start + page.length < rows.length;
  return {
    items: page.map((r) => ({
      id: r.id,
      type: r.type, // earn | use | expire
      amount: r.type === 'earn' ? r.amount : -r.amount, // 부호까지 서버가 정한다
      reason: r.reason,
      sourceLabel: r.source_label, // 어떤 기록에서 생겼는지
      createdAt: r.created_at,
      expiresAt: r.type === 'earn' ? r.expires_at : null,
    })),
    nextCursor: hasMore ? encodeCursor(page[page.length - 1]) : null,
  };
}

// ── 결제에서 쓰는 적립금 (계산은 전부 서버) ─────────────────────
export async function getBalance(userId) {
  const rows = await syncExpired(userId);
  return rows.filter((r) => r.type === 'earn').reduce((sum, r) => sum + r.remaining, 0);
}

// 먼저 소멸되는 적립분부터 차감한다 (FIFO). 결제가 끝난 뒤에만 부른다.
export async function spendPoints(userId, amount, { reason, sourceLabel }) {
  if (amount <= 0) return;
  const lots = (await syncExpired(userId))
    .filter((r) => r.type === 'earn' && r.remaining > 0)
    .sort((a, b) => a.expires_at.localeCompare(b.expires_at));
  const balance = lots.reduce((s, r) => s + r.remaining, 0);
  if (amount > balance) throw new AppError(409, 'POINTS_EXCEEDED', '보유 적립금보다 많이 쓸 수 없어요.');
  await pointLedgerRepository.insert({
    user_id: userId,
    type: 'use',
    amount,
    reason,
    source_label: sourceLabel,
    created_at: new Date().toISOString(),
  });
  let left = amount;
  for (const lot of lots) {
    if (left <= 0) break;
    const take = Math.min(lot.remaining, left);
    left -= take;
    await pointLedgerRepository.update(lot.id, { remaining: lot.remaining - take });
  }
}

export async function earnPoints(userId, amount, { reason, sourceLabel }) {
  if (amount <= 0) return;
  const now = new Date().toISOString();
  await pointLedgerRepository.insert({
    user_id: userId,
    type: 'earn',
    amount,
    remaining: amount,
    reason,
    source_label: sourceLabel,
    created_at: now,
    expires_at: addDays(now, POINT_RULES.EXPIRE_DAYS),
  });
}
