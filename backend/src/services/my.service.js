// MY — 내 정보 · 우리 가족 · 기념일 · 내 자료 관리 · 알림 설정 (노션 Y-01 ~ Y-05)
import { PROVIDER_LABEL } from '../constants/auth.js';
import { ANNIVERSARY_NOTIFY_OPTIONS, STORAGE_RULES } from '../constants/records.js';
import * as anniversaryRepository from '../repositories/anniversary.repository.js';
import * as demoRepository from '../repositories/demo.repository.js';
import * as familyMemberRepository from '../repositories/familyMember.repository.js';
import * as notificationSettingRepository from '../repositories/notificationSetting.repository.js';
import * as photoRepository from '../repositories/photo.repository.js';
import * as projectMediaRepository from '../repositories/projectMedia.repository.js';
import * as projectRepository from '../repositories/project.repository.js';
import * as storageSettingRepository from '../repositories/storageSetting.repository.js';
import * as userAccountRepository from '../repositories/userAccount.repository.js';
import * as userProfileRepository from '../repositories/userProfile.repository.js';
import * as userRepository from '../repositories/user.repository.js';
import { AppError } from '../utils/AppError.js';
import { addDays, daysUntil, isValidDate, kstDateToIso, todayKst } from '../utils/dates.js';
import { bool, int, oneOf, pick, str } from '../utils/validate.js';
import { buildProfile, isProfileComplete, nameField, phoneField } from './auth.service.js';

// ── 내 정보 (Y-01 프로필 카드) ───────────────────────────────
export async function getMe(user) {
  let row = await userRepository.findById(user.id);
  // 로그인한 실제 사용자면 이메일을 프로필에 맞춰 둔다
  if (user.email && row.email !== user.email) {
    row = await userRepository.update(user.id, {
      email: user.email,
      nickname: row.email ? row.nickname : user.email.split('@')[0],
    });
  }
  const profile = await userProfileRepository.findByUser(user);
  const projects = await projectRepository.findAllByOwner(user.id);
  const books = projects.filter((p) => p.status === 'completed');
  const restored = (await photoRepository.findAllByProjects(books.map((b) => b.id))).filter(
    (p) => p.status === 'restored',
  );
  const provider = user.isDemo ? 'demo' : (user.provider ?? 'email');
  return {
    id: row.id,
    nickname: profile?.name ?? row.nickname,
    name: profile?.name ?? null,
    phone: profile?.phone ?? null,
    email: row.email,
    provider,
    providerLabel: PROVIDER_LABEL[provider] ?? provider,
    marketingAgreed: Boolean(profile?.marketingAgreed),
    // 시연 계정은 기본 정보 입력을 건너뛴다
    profileCompleted: user.isDemo ? true : isProfileComplete(profile),
    suggestedName: profile?.name ?? user.socialName ?? null,
    isDemo: Boolean(user.isDemo),
    stats: { books: books.length, restoredPhotos: restored.length },
  };
}

// public.users(통합본 01)의 이름 · 휴대폰도 맞춰 둔다 (시연 모드에서는 아무 것도 안 한다)
async function syncUserRow(user, profile) {
  if (user.isDemo) return;
  await userAccountRepository.upsertProfile({ id: user.id, email: user.email, name: profile.name, phone: profile.phone });
}

// 소셜 첫 로그인 · 기본 정보가 없는 계정 — 이름 · 휴대폰 · 약관 동의를 한 번에 받는다
export async function completeProfile(user, body = {}) {
  const current = await userProfileRepository.findByUser(user);
  if (isProfileComplete(current)) {
    throw new AppError(409, 'PROFILE_ALREADY_COMPLETED', '이미 기본 정보를 입력했어요. 내 정보에서 고칠 수 있어요.');
  }
  const saved = await userProfileRepository.save(user.id, buildProfile(body));
  await syncUserRow(user, saved);
  return getMe({ ...user, profile: saved });
}

// 내 정보 수정 — 이름 · 휴대폰 · 소식 받기
export async function updateProfile(user, body = {}) {
  const current = await userProfileRepository.findByUser(user);
  if (!isProfileComplete(current)) {
    throw new AppError(409, 'PROFILE_INCOMPLETE', '기본 정보를 먼저 입력해 주세요.');
  }
  const patch = pick(body, ['name', 'phone', 'marketingAgreed']);
  const next = { ...current };
  if ('name' in patch) next.name = nameField(patch.name);
  if ('phone' in patch) next.phone = phoneField(patch.phone);
  if ('marketingAgreed' in patch) {
    const agreed = bool(patch.marketingAgreed, '소식 받기');
    if (agreed !== Boolean(current.marketingAgreed)) {
      next.marketingAgreed = agreed;
      next.marketingAgreedAt = agreed ? new Date().toISOString() : null;
    }
  }
  const saved = await userProfileRepository.save(user.id, next);
  await syncUserRow(user, saved);
  return getMe({ ...user, profile: saved }); // 저장 직후 응답에 새 값이 보이도록
}

// ── 우리 가족 (Y-02) ────────────────────────────────────────
// 호칭 그대로 쓴다 (외할머니, 큰외삼촌). 실명을 강제하지 않는다.
// 등록한 인물은 사진 정보 입력의 태그 후보가 된다 → 제작 파트가 GET /my/family 를 쓴다.
const toFamily = (m) => ({ id: m.id, name: m.name, relation: m.relation, photoTone: m.photo_tone ?? 0 });

export async function listFamily(userId) {
  return (await familyMemberRepository.findAllByOwner(userId)).map(toFamily);
}

async function getOwnedFamily(userId, id) {
  const member = await familyMemberRepository.findById(id);
  if (!member || member.owner_id !== userId) {
    throw new AppError(404, 'FAMILY_MEMBER_NOT_FOUND', '등록된 가족을 찾을 수 없습니다.');
  }
  return member;
}

export async function addFamily(userId, body = {}) {
  const existing = await familyMemberRepository.findAllByOwner(userId);
  if (existing.length >= 30) throw new AppError(400, 'FAMILY_LIMIT', '가족은 30명까지 등록할 수 있어요.');
  const name = str(body.name, '호칭', { max: 20 });
  if (existing.some((m) => m.name === name)) {
    throw new AppError(409, 'FAMILY_DUPLICATE', `'${name}'은(는) 이미 등록돼 있어요.`);
  }
  await userAccountRepository.ensureRow({ id: userId }); // DB 저장 시 family_members.user_id → users(id)
  const created = await familyMemberRepository.insert({
    owner_id: userId,
    name,
    relation: str(body.relation, '관계', { max: 20, optional: true }),
    photo_tone: existing.length % 6,
  });
  return toFamily(created);
}

export async function updateFamily(userId, id, body = {}) {
  await getOwnedFamily(userId, id);
  const patch = {};
  if (body.name !== undefined) patch.name = str(body.name, '호칭', { max: 20 });
  if (body.relation !== undefined) patch.relation = str(body.relation, '관계', { max: 20, optional: true });
  return toFamily(await familyMemberRepository.update(id, patch));
}

// 인물 삭제 시 이미 달린 태그를 어떻게 할지 묻는다: keep(태그를 글자로 남김) / remove(태그 지움)
//   TODO(제작 파트 연동): 인물 태그 테이블이 생기면 tagPolicy 에 따라 처리. (인물 태그는 MVP 제외)
export async function removeFamily(userId, id, query = {}) {
  await getOwnedFamily(userId, id);
  const tagPolicy = oneOf(query.tags ?? 'keep', '태그 처리', ['keep', 'remove']);
  await anniversaryRepository.clearFamilyMember(userId, id);
  await familyMemberRepository.remove(id);
  return { id, deleted: true, tagPolicy };
}

// ── 기념일 (Y-03) ───────────────────────────────────────────
// 등록하면 홈의 D-day 배너와 기념일 제안(A-01)이 작동한다 → 홈 파트가 GET /my/anniversaries 를 쓴다.
function nextOccurrence(a) {
  const today = todayKst();
  if (!a.repeat_yearly) return a.year ? kstDateToIso(a.year, a.month, a.day) : null;
  let year = today.year;
  const passed = a.month < today.month || (a.month === today.month && a.day < today.day);
  if (passed) year += 1;
  // 2월 29일은 윤년이 아니면 2월 28일로
  const day = isValidDate(year, a.month, a.day) ? a.day : 28;
  return kstDateToIso(year, a.month, day);
}

function toAnniversary(a, familyById) {
  const next = nextOccurrence(a);
  return {
    id: a.id,
    name: a.name,
    month: a.month,
    day: a.day,
    year: a.year,
    repeatYearly: a.repeat_yearly,
    familyMemberId: a.family_member_id,
    familyMemberName: familyById.get(a.family_member_id)?.name ?? null,
    notifyDaysBefore: a.notify_days_before,
    nextDate: next,
    dday: next ? daysUntil(next) : null,
  };
}

export async function listAnniversaries(userId) {
  const [rows, family] = await Promise.all([
    anniversaryRepository.findAllByOwner(userId),
    familyMemberRepository.findAllByOwner(userId),
  ]);
  const familyById = new Map(family.map((m) => [m.id, m]));
  return rows
    .map((a) => toAnniversary(a, familyById))
    .sort((a, b) => {
      // 다가오는 것 먼저, 지난 1회성 기념일은 맨 뒤
      const da = a.dday ?? Infinity;
      const dbb = b.dday ?? Infinity;
      if ((da < 0) !== (dbb < 0)) return da < 0 ? 1 : -1;
      return da - dbb;
    });
}

async function parseAnniversary(userId, body, partial = false) {
  const out = {};
  const has = (k) => !partial || body[k] !== undefined;
  if (has('name')) out.name = str(body.name, '기념일 이름', { max: 30 });
  if (has('repeatYearly')) out.repeat_yearly = bool(body.repeatYearly ?? true, '매년 반복');
  if (has('month')) out.month = int(body.month, '월', { min: 1, max: 12 });
  if (has('day')) out.day = int(body.day, '일', { min: 1, max: 31 });
  if (has('year')) out.year = int(body.year, '연도', { min: 1900, max: 2100, optional: true });
  if (has('notifyDaysBefore')) {
    const list = Array.isArray(body.notifyDaysBefore) ? body.notifyDaysBefore.map(Number) : [];
    const valid = [...new Set(list)].filter((d) => ANNIVERSARY_NOTIFY_OPTIONS.includes(d)).sort((a, b) => b - a);
    if (valid.length === 0) throw new AppError(400, 'INVALID_INPUT', '알림 시점을 하나 이상 골라주세요.');
    out.notify_days_before = valid;
  }
  if (has('familyMemberId')) {
    if (body.familyMemberId) {
      await getOwnedFamily(userId, body.familyMemberId);
      out.family_member_id = body.familyMemberId;
    } else {
      out.family_member_id = null;
    }
  }
  return out;
}

function assertValidDay(row) {
  const year = row.year ?? 2024; // 매년 반복이면 윤년 기준으로 2월 29일까지 허용
  if (!isValidDate(year, row.month, row.day)) {
    throw new AppError(400, 'INVALID_INPUT', '날짜가 올바르지 않아요.');
  }
  if (!row.repeat_yearly && !row.year) {
    throw new AppError(400, 'INVALID_INPUT', '한 번만 챙기는 기념일은 연도가 필요해요.');
  }
}

async function getOwnedAnniversary(userId, id) {
  const row = await anniversaryRepository.findById(id);
  if (!row || row.owner_id !== userId) {
    throw new AppError(404, 'ANNIVERSARY_NOT_FOUND', '기념일을 찾을 수 없습니다.');
  }
  return row;
}

async function viewAnniversary(userId, row) {
  const family = await familyMemberRepository.findAllByOwner(userId);
  return toAnniversary(row, new Map(family.map((m) => [m.id, m])));
}

export async function addAnniversary(userId, body = {}) {
  const row = await parseAnniversary(userId, { repeatYearly: true, notifyDaysBefore: [14, 7], ...body });
  assertValidDay(row);
  if (row.repeat_yearly) row.year = null;
  await userAccountRepository.ensureRow({ id: userId }); // DB 저장 시 anniversaries.user_id → users(id)
  const created = await anniversaryRepository.insert({ owner_id: userId, ...row });
  return viewAnniversary(userId, created);
}

export async function updateAnniversary(userId, id, body = {}) {
  const current = await getOwnedAnniversary(userId, id);
  const patch = await parseAnniversary(userId, body, true);
  const merged = { ...current, ...patch };
  assertValidDay(merged);
  if (merged.repeat_yearly) patch.year = null;
  return viewAnniversary(userId, await anniversaryRepository.update(id, patch));
}

export async function removeAnniversary(userId, id) {
  await getOwnedAnniversary(userId, id);
  await anniversaryRepository.remove(id);
  return { id, deleted: true };
}

// ── 내 자료 관리 (Y-04) ─────────────────────────────────────
// 가족사진과 음성은 민감한 자료다. 언제까지 들고 있는지 고객이 알고 통제할 수 있어야 한다.
//   원본 고해상도 파일 기본 90일 뒤 삭제 · 삭제 전 안내 · 삭제 요청은 유예 기간(실수 복구)
export function retentionInfo(setting) {
  const deleteAt = setting.keep_originals
    ? null
    : addDays(setting.retention_base_at, STORAGE_RULES.RETENTION_DAYS);
  const daysLeft = deleteAt ? daysUntil(deleteAt) : null;
  return {
    keepOriginals: setting.keep_originals,
    retentionDays: STORAGE_RULES.RETENTION_DAYS,
    deleteAt,
    daysLeft,
    noticeSoon: daysLeft !== null && daysLeft <= STORAGE_RULES.NOTICE_DAYS,
  };
}

// 용량은 장당 평균치로 추정한다 (TODO: Storage 메타데이터로 실제 용량)
const AVG_BYTES = { restored: 21 * 1024 ** 2, original: 25 * 1024 ** 2 };

export async function getStorage(userId) {
  const setting = await storageSettingRepository.findByUser(userId);
  const projects = await projectRepository.findAllByOwner(userId);
  const ids = projects.map((p) => p.id);
  const photos = await photoRepository.findAllByProjects(ids);
  const restored = photos.filter((p) => p.status === 'restored').length;
  const originals = photos.filter((p) => p.status !== 'restored' && !p.hidden_as_duplicate).length;
  const voices = (await projectMediaRepository.findAllByProjects(ids)).filter((m) => m.kind === 'voice');

  const deletion = setting.deletion_requested_at
    ? {
        requestedAt: setting.deletion_requested_at,
        scheduledAt: addDays(setting.deletion_requested_at, STORAGE_RULES.DELETE_GRACE_DAYS),
        graceDays: STORAGE_RULES.DELETE_GRACE_DAYS,
      }
    : null;

  return {
    ...retentionInfo(setting),
    reviewConsent: setting.review_consent,
    deletion,
    holdings: {
      restoredPhotos: { count: restored, bytes: restored * AVG_BYTES.restored },
      familyOriginals: { count: originals, bytes: originals * AVG_BYTES.original },
      voices: {
        count: voices.length,
        minutes: Math.round(voices.reduce((s, v) => s + v.duration_sec, 0) / 60),
      },
    },
  };
}

export async function updateStorage(userId, body = {}) {
  const setting = await storageSettingRepository.findByUser(userId);
  const input = pick(body, ['keepOriginals', 'reviewConsent']);
  const patch = {};
  if (input.keepOriginals !== undefined) {
    patch.keep_originals = bool(input.keepOriginals, '원본 계속 보관하기');
    // 보관을 끄면 오늘부터 다시 90일을 센다 — 조용히 바로 지우지 않는다
    if (!patch.keep_originals && setting.keep_originals) patch.retention_base_at = new Date().toISOString();
  }
  if (input.reviewConsent !== undefined) patch.review_consent = bool(input.reviewConsent, '후기 사용 동의');
  await storageSettingRepository.update(setting.id, patch);
  return getStorage(userId);
}

export async function requestDeletion(userId) {
  const setting = await storageSettingRepository.findByUser(userId);
  if (setting.deletion_requested_at) {
    throw new AppError(409, 'DELETION_ALREADY_REQUESTED', '이미 삭제를 요청하셨어요.');
  }
  await storageSettingRepository.update(setting.id, { deletion_requested_at: new Date().toISOString() });
  // TODO(운영): 유예 기간이 끝나면 Storage 원본 삭제 작업 실행
  return getStorage(userId);
}

export async function cancelDeletion(userId) {
  const setting = await storageSettingRepository.findByUser(userId);
  if (!setting.deletion_requested_at) {
    throw new AppError(409, 'DELETION_NOT_REQUESTED', '삭제 요청이 없어요.');
  }
  await storageSettingRepository.update(setting.id, { deletion_requested_at: null });
  return getStorage(userId);
}

// 전체 내려받기 — 압축 파일을 만들어 알림으로 보낸다 (TODO: Storage 압축 작업 · 서명 URL)
export async function requestExport(userId) {
  await storageSettingRepository.findByUser(userId);
  return {
    status: 'preparing',
    message: '내려받기 파일을 준비하고 있어요. 준비되면 알림으로 링크를 보내드려요.',
  };
}

// ── 알림 설정 (Y-05) ────────────────────────────────────────
const toNotifications = (s) => ({
  orderProgress: s.order_progress,
  proofArrived: s.proof_arrived,
  anniversary: s.anniversary,
});

export async function getNotifications(userId) {
  return toNotifications(await notificationSettingRepository.findByUser(userId));
}

export async function updateNotifications(userId, body = {}) {
  const setting = await notificationSettingRepository.findByUser(userId);
  const patch = {};
  if (body.orderProgress !== undefined) patch.order_progress = bool(body.orderProgress, '주문 진행 알림');
  if (body.proofArrived !== undefined) patch.proof_arrived = bool(body.proofArrived, '시안 도착 알림');
  if (body.anniversary !== undefined) patch.anniversary = bool(body.anniversary, '기념일 알림');
  return toNotifications(await notificationSettingRepository.update(setting.id, patch));
}

// ── 시연 리허설용 ───────────────────────────────────────────
export async function resetDemo(userId) {
  await demoRepository.resetUser(userId);
  return { reset: true };
}
