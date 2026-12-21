// N-06 공동 보관함 — 완성된 책을 가족 · 연인 · 친구와 같이 보고, 그 뒤에도 사진을 계속 더하는 곳.
//   노션 「3차 발표」: 연인 보관함은 없애고 보관함은 내 기록의 공동 보관함으로 / 가족이 올린 사진은 다음 제안의 재료
//   - 1년이 지나거나 새 사진이 쌓이면 → 개정판 제안
//   - 명절이 다가오면 → 보관함 사진으로 미니 캘린더 제안
//   사진은 「사진 추가 받기」 링크(G-03 가족 업로드와 같은 화면)로 받는다. 링크는 보관함용(purpose: 'vault')이라 완성된 책에도 쓸 수 있다.
import { INVITE_RULES, PRODUCT_LABEL, SHELF_STATUSES, VAULT_RULES } from '../constants/records.js';
import * as inviteLinkRepository from '../repositories/inviteLink.repository.js';
import * as photoRepository from '../repositories/photo.repository.js';
import * as projectMemberRepository from '../repositories/projectMember.repository.js';
import * as projectRepository from '../repositories/project.repository.js';
import { AppError } from '../utils/AppError.js';
import { DAY_MS, addDays, daysUntil } from '../utils/dates.js';
import { int } from '../utils/validate.js';
import { randomBytes } from 'node:crypto';
import { getOwnedProject } from './projectTimeline.js';
import { listVaultItems } from './recipeCollect.service.js';
import { listVaultPhotos } from './gatherAlbum.service.js';

const ROLE_LABEL = { viewer_uploader: '보기 · 사진 추가', contributor: '사진 추가', viewer: '보기', editor: '함께 편집' };
const RECENT_PHOTO_LIMIT = 12;

const isActiveLink = (link) => !link.revoked_at && new Date(link.expires_at).getTime() > Date.now();
const toLink = (link) => ({ token: link.token, path: `/gather/join/${link.token}`, expiresAt: link.expires_at });

// 책을 만든 뒤 가족이 올린 사진 = 보관함에 새로 쌓인 사진 (책에 들어간 사진 · 주문자 본인 사진은 빼고)
function isVaultPhoto(photo, book) {
  if (photo.hidden_as_duplicate) return false;
  const after = book.completed_at ? photo.created_at > book.completed_at : true;
  return after && (photo.member_id || photo.vault === true);
}

const monthsSince = (iso) => (iso ? Math.floor((Date.now() - new Date(iso).getTime()) / (30 * DAY_MS)) : 0);

function nextHoliday(now = Date.now()) {
  return VAULT_RULES.HOLIDAYS.map((h) => ({ ...h, at: new Date(`${h.date}T00:00:00+09:00`).getTime() }))
    .filter((h) => h.at > now)
    .sort((a, b) => a.at - b.at)[0];
}

// GET /shelf/vault
export async function getVault(userId) {
  const books = (await projectRepository.findAllByOwner(userId, SHELF_STATUSES)).sort((a, b) =>
    (b.completed_at ?? b.updated_at).localeCompare(a.completed_at ?? a.updated_at),
  );

  const shelfBooks = [];
  const members = new Map(); // 이름 → { name, role, photoCount }
  const photos = [];
  for (const book of books) {
    const shared = (await projectMemberRepository.findAllByProject(book.id)).filter((m) => m.role !== 'owner');
    const bookPhotos = (await photoRepository.findAllByProject(book.id)).filter((p) => isVaultPhoto(p, book));
    if (shared.length === 0 && bookPhotos.length === 0) continue; // 가족과 나누지 않은 책은 보관함에 없다

    for (const m of shared) {
      const name = m.display_name ?? '함께하는 사람';
      const prev = members.get(name);
      members.set(name, {
        name,
        role: m.role,
        roleLabel: ROLE_LABEL[m.role] ?? '보기',
        photoCount: (prev?.photoCount ?? 0) + bookPhotos.filter((p) => p.member_id === m.id).length,
      });
    }
    for (const p of bookPhotos) photos.push({ ...p, bookId: book.id, bookTitle: book.title });

    const links = await inviteLinkRepository.findAllByProject(book.id);
    const active = links.find((l) => l.purpose === 'vault' && isActiveLink(l));
    shelfBooks.push({
      id: book.id,
      title: book.title,
      productLabel: PRODUCT_LABEL[book.product_type],
      productType: book.product_type,
      coverTone: book.cover_tone ?? book.thumb_tone ?? 0,
      year: (book.completed_at ?? book.created_at).slice(0, 4),
      completedAt: book.completed_at ?? null,
      sharedWith: shared.map((m) => m.display_name ?? '함께하는 사람'),
      newPhotoCount: bookPhotos.length,
      monthsSinceMade: monthsSince(book.completed_at),
      invite: active ? toLink(active) : null,
    });
  }

  photos.sort((a, b) => b.created_at.localeCompare(a.created_at));

  // ── 다음 제안 ──
  const suggestions = [];
  for (const book of shelfBooks) {
    if (book.monthsSinceMade >= VAULT_RULES.REVISION_AFTER_MONTHS || book.newPhotoCount >= VAULT_RULES.REVISION_MIN_NEW_PHOTOS) {
      suggestions.push({
        type: 'revision',
        projectId: book.id,
        title: `「${book.title}」 개정판`,
        description:
          book.newPhotoCount > 0
            ? `만든 지 ${book.monthsSinceMade}개월 · 함께 새로 올린 사진 ${book.newPhotoCount}장을 더해 다시 만들어요`
            : `만든 지 ${book.monthsSinceMade}개월 · 그동안 모은 사진으로 다시 만들어요`,
        to: `/records/${book.id}/reorder?type=revision`,
      });
      break; // 한 번에 하나만 크게
    }
  }
  const holiday = nextHoliday();
  const dday = holiday ? daysUntil(new Date(holiday.at).toISOString()) : null;
  if (holiday && dday <= VAULT_RULES.CALENDAR_LEAD_DAYS && photos.length > 0) {
    suggestions.push({
      type: 'calendar',
      title: `${holiday.name} 미니 캘린더`,
      description: `${holiday.name}까지 D-${dday} · 보관함 사진 ${photos.length}장으로 12달을 채워요`,
      dday,
      to: null, // TODO(제작 파트): 미니 캘린더 상품 · 주문 흐름이 생기면 연결
    });
  }

  // 레시피 「링크로 모으기」로 받은 영상 · 녹음 · 메모 · 사진도 공동 보관함에 함께 쌓는다.
  // 사진첩 「함께 사진 모으기」 초대 링크로 가족이 올린 사진도 공동 보관함에 함께 쌓는다.
  const [recipe, album] = await Promise.all([listVaultItems(userId), listVaultPhotos(userId)]);

  return {
    recipe,
    album,
    members: [...members.values()],
    books: shelfBooks,
    photos: {
      total: photos.length,
      recent: photos.slice(0, RECENT_PHOTO_LIMIT).map((p) => ({
        id: p.id,
        tone: p.tone ?? 0,
        thumbDataUrl: p.thumb_data_url ?? null,
        uploaderName: p.uploader_name ?? '함께하는 사람',
        bookTitle: p.bookTitle,
        createdAt: p.created_at,
      })),
    },
    suggestions,
    expireDayOptions: INVITE_RULES.EXPIRE_DAY_OPTIONS,
  };
}

// POST /shelf/vault/invite { projectId, expireDays } — 완성된 책에 가족 사진을 더 받을 링크 (이전 보관함 링크는 회수)
export async function createVaultInvite(userId, body = {}) {
  const book = await getOwnedProject(userId, String(body.projectId ?? ''));
  if (!SHELF_STATUSES.includes(book.status)) {
    throw new AppError(409, 'NOT_IN_SHELF', '완성된 책에만 보관함 링크를 만들 수 있어요.');
  }
  const days = int(body.expireDays ?? INVITE_RULES.DEFAULT_EXPIRE_DAYS, '만료 기간', { min: 1, max: 30 });
  const now = new Date().toISOString();
  for (const link of await inviteLinkRepository.findAllByProject(book.id)) {
    if (isActiveLink(link)) await inviteLinkRepository.update(link.id, { revoked_at: now });
  }
  const link = await inviteLinkRepository.insert({
    project_id: book.id,
    token: randomBytes(9).toString('base64url'),
    created_by: userId,
    purpose: 'vault',
    expires_at: addDays(now, days),
    revoked_at: null,
  });
  return toLink(link);
}
