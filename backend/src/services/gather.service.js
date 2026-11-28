// 가족 공동 수집 — 수집 현황 · 초대 링크 · 가족 업로드(웹) · 중복 합침 (노션 G-01 ~ G-04)
//
// 권한 (노션 N-07 › 권한 용어 정리)
//   주문자     : 전부 (최종 선별 · 시안 승인 · 주문은 주문자만)
//   링크 가족  : 「자료 올리기」만 — 사진 업로드, 자기가 올린 사진만 삭제. 다른 기록은 보이지 않는다.
import { randomBytes } from 'node:crypto';
import { DUPLICATE_HASH_DISTANCE, INVITE_RULES, LOW_RES_PIXELS } from '../constants/records.js';
import * as inviteLinkRepository from '../repositories/inviteLink.repository.js';
import * as photoDuplicateRepository from '../repositories/photoDuplicate.repository.js';
import * as photoRepository from '../repositories/photo.repository.js';
import * as projectMemberRepository from '../repositories/projectMember.repository.js';
import * as projectRepository from '../repositories/project.repository.js';
import * as storageSettingRepository from '../repositories/storageSetting.repository.js';
import * as userRepository from '../repositories/user.repository.js';
import { AppError } from '../utils/AppError.js';
import { addDays } from '../utils/dates.js';
import { int, str } from '../utils/validate.js';
import * as gatherAlbum from './gatherAlbum.service.js';
import { getOwnedProject } from './projectTimeline.js';

const COLLECTABLE = ['draft', 'collecting'];

const isActiveLink = (link) => !link.revoked_at && new Date(link.expires_at).getTime() > Date.now();

const toLink = (link) => ({
  token: link.token,
  path: `/gather/join/${link.token}`,
  expiresAt: link.expires_at,
  revokedAt: link.revoked_at,
  createdAt: link.created_at,
  active: isActiveLink(link),
});

const toPhoto = (p) => ({
  id: p.id,
  tone: p.tone ?? 0,
  thumbUrl: p.thumb_data_url ?? null,
  width: p.width,
  height: p.height,
  uploaderName: p.uploader_name,
  lowRes: p.width * p.height < LOW_RES_PIXELS,
  createdAt: p.created_at,
});

// ── G-01 수집 현황 ──────────────────────────────────────────
export async function getSummary(userId, projectId) {
  const project = await getOwnedProject(userId, projectId);
  // 실제 DB 프로젝트(사진첩) → 사진첩 데이터를 그대로 보여준다
  if (projectRepository.isDbProject(project)) return gatherAlbum.getSummary(project);
  const [photos, members, links] = await Promise.all([
    photoRepository.findAllByProject(project.id),
    projectMemberRepository.findAllByProject(project.id),
    inviteLinkRepository.findAllByProject(project.id),
  ]);

  const merged = photos.filter((p) => p.hidden_as_duplicate);
  const usable = photos.filter((p) => !p.hidden_as_duplicate);
  const selected = usable.filter((p) => p.selected);

  // 누가 올렸나 — 가족별 기여 (공개하면 참여를 유도한다)
  const contributors = members
    .map((m) => ({
      memberId: m.id,
      name: m.role === 'owner' ? '나' : m.display_name,
      isOwner: m.role === 'owner',
      count: photos.filter((p) => p.member_id === m.id).length,
      joinedAt: m.joined_at ?? m.created_at,
    }))
    .sort((a, b) => b.count - a.count);

  // 같은 날끼리 묶었어요 — 촬영 정보(EXIF) + 사진 간 유사도로 분류한 결과
  const groups = new Map();
  for (const p of photos) {
    const key = p.group_key ?? 'unknown';
    if (!groups.has(key)) {
      groups.set(key, { key, label: p.group_label ?? '날짜 모름', yearLabel: p.year_label, count: 0, mergedCount: 0, tone: p.tone ?? 0, cover: null });
    }
    const g = groups.get(key);
    if (p.hidden_as_duplicate) g.mergedCount += 1;
    else {
      g.count += 1;
      if (!g.cover && p.thumb_data_url) g.cover = p.thumb_data_url;
    }
  }

  const activeLink = links.find(isActiveLink) ?? null;
  return {
    project: { id: project.id, title: project.title, status: project.status, canCollect: COLLECTABLE.includes(project.status) },
    totals: {
      uploaded: photos.length,
      merged: merged.length,
      usable: usable.length,
      selected: selected.length,
    },
    familyCount: members.length,
    contributors,
    groups: [...groups.values()].sort((a, b) => (a.key === 'unknown') - (b.key === 'unknown') || (a.yearLabel ?? '').localeCompare(b.yearLabel ?? '')),
    invite: activeLink ? toLink(activeLink) : null,
    invites: links.map(toLink),
    expireDayOptions: INVITE_RULES.EXPIRE_DAY_OPTIONS,
  };
}

// ── G-02 초대 링크 ──────────────────────────────────────────
// 새 링크를 만들면 이전 링크는 회수된다 (링크는 프로젝트당 1개만 살아 있다)
export async function createInvite(userId, projectId, body = {}) {
  const project = await getOwnedProject(userId, projectId);
  if (projectRepository.isDbProject(project)) return gatherAlbum.createInvite(userId, project);
  if (!COLLECTABLE.includes(project.status)) {
    throw new AppError(409, 'GATHER_CLOSED', '제작이 시작된 프로젝트에는 사진을 더 모을 수 없어요.');
  }
  const days = int(body.expireDays ?? INVITE_RULES.DEFAULT_EXPIRE_DAYS, '만료 기간', { min: 1, max: 30 });
  const now = new Date().toISOString();
  for (const link of await inviteLinkRepository.findAllByProject(project.id)) {
    if (isActiveLink(link)) await inviteLinkRepository.update(link.id, { revoked_at: now });
  }
  const link = await inviteLinkRepository.insert({
    project_id: project.id,
    token: randomBytes(9).toString('base64url'),
    created_by: userId,
    expires_at: addDays(now, days),
    revoked_at: null,
  });
  if (project.status === 'draft') await projectRepository.update(project.id, { status: 'collecting' });
  return toLink(link);
}

// 링크가 외부로 새면 회수 버튼으로 즉시 무효화
export async function revokeInvite(userId, projectId, token) {
  const project = await getOwnedProject(userId, projectId);
  if (projectRepository.isDbProject(project)) return gatherAlbum.revokeInvite(project);
  const link = await inviteLinkRepository.findByToken(token);
  if (!link || link.project_id !== project.id) {
    throw new AppError(404, 'INVITE_NOT_FOUND', '초대 링크를 찾을 수 없습니다.');
  }
  return toLink(await inviteLinkRepository.update(link.id, { revoked_at: new Date().toISOString() }));
}

// ── G-03 가족 업로드 (비로그인, 토큰 인증) ──────────────────
// 링크를 받은 사람은 해당 프로젝트에만 접근한다. 응답에 다른 기록은 절대 싣지 않는다.
async function resolveToken(token) {
  const link = await inviteLinkRepository.findByToken(String(token ?? ''));
  if (!link) throw new AppError(404, 'INVITE_NOT_FOUND', '링크가 올바르지 않아요. 보낸 분께 다시 받아주세요.');
  if (link.revoked_at) throw new AppError(410, 'INVITE_REVOKED', '더 이상 쓸 수 없는 링크예요. 보낸 분께 새 링크를 받아주세요.');
  if (new Date(link.expires_at).getTime() <= Date.now()) {
    throw new AppError(410, 'INVITE_EXPIRED', '링크 기간이 끝났어요. 보낸 분께 새 링크를 받아주세요.');
  }
  const project = await projectRepository.findById(link.project_id);
  // 보관함 링크(purpose: 'vault')는 완성된 책에도 사진을 더 받는다 (N-06 가족 공동 보관함)
  const vaultOpen = link.purpose === 'vault' && project?.status === 'completed';
  if (!project || (!COLLECTABLE.includes(project.status) && !vaultOpen)) {
    throw new AppError(410, 'GATHER_CLOSED', '사진 모으기가 끝났어요. 함께해 주셔서 고마워요.');
  }
  return { link, project };
}

const guestKeyOf = (value) => str(value, '기기 정보', { min: 16, max: 64 });

async function myUploads(projectId, guestKey) {
  const member = guestKey ? await projectMemberRepository.findGuest(projectId, guestKey) : null;
  if (!member) return { member: null, photos: [] };
  const photos = (await photoRepository.findAllByProject(projectId)).filter((p) => p.member_id === member.id);
  return { member, photos };
}

export async function getJoinInfo(token, guestKey) {
  const { link, project } = await resolveToken(token);
  const owner = await userRepository.findById(project.owner_id);
  const { member, photos } = await myUploads(project.id, guestKey);
  return {
    projectTitle: project.title,
    ownerName: owner?.nickname ?? 'RE 회원',
    expiresAt: link.expires_at,
    myName: member?.display_name ?? null,
    myCount: photos.length,
    myPhotos: photos.map(toPhoto),
  };
}

// 8×8 평균 해시(16진수 16자리) 해밍 거리
function hamming(a, b) {
  let x = BigInt(`0x${a}`) ^ BigInt(`0x${b}`);
  let count = 0;
  while (x) {
    count += Number(x & 1n);
    x >>= 1n;
  }
  return count;
}

function groupFromDate(takenAt) {
  const d = takenAt ? new Date(takenAt) : null;
  if (!d || Number.isNaN(d.getTime()) || d.getFullYear() < 1900) {
    return { group_key: 'unknown', group_label: '날짜 모름', year_label: null };
  }
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return { group_key: `d-${y}-${m}-${day}`, group_label: `${y}년 ${m}월 ${day}일`, year_label: `${y}년` };
}

// 비슷한 사진이 이미 있으면 해상도가 높은 쪽을 대표로 남기고 나머지는 숨긴다 (지우지 않는다)
async function mergeIfDuplicate(projectId, photo) {
  if (!photo.hash) return false;
  const candidates = (await photoRepository.findAllByProject(projectId)).filter(
    (p) => p.id !== photo.id && !p.hidden_as_duplicate && p.hash && hamming(p.hash, photo.hash) <= DUPLICATE_HASH_DISTANCE,
  );
  if (candidates.length === 0) return false;
  const existing = candidates[0];
  const newIsBetter = photo.width * photo.height > existing.width * existing.height;
  const rep = newIsBetter ? photo : existing;
  const hidden = newIsBetter ? existing : photo;

  await photoRepository.update(hidden.id, { hidden_as_duplicate: true, selected: false });
  if (newIsBetter && existing.selected) await photoRepository.update(photo.id, { selected: true });
  // 같은 날 묶음은 대표 사진 쪽을 따른다
  await photoRepository.update(photo.id, {
    group_key: existing.group_key,
    group_label: existing.group_label,
    year_label: existing.year_label,
  });

  const group = await photoDuplicateRepository.findActiveByRepresentative(projectId, existing.id);
  if (group) {
    await photoDuplicateRepository.update(group.id, {
      representative_photo_id: rep.id,
      merged_photo_ids: [...group.merged_photo_ids.filter((id) => id !== rep.id), hidden.id],
    });
  } else {
    await photoDuplicateRepository.insert({
      project_id: projectId,
      representative_photo_id: rep.id,
      merged_photo_ids: [hidden.id],
      split_at: null,
    });
  }
  return true;
}

export async function uploadPhoto(token, body = {}) {
  const { project } = await resolveToken(token);
  const guestKey = guestKeyOf(body.guestKey);
  const uploaderName = str(body.uploaderName, '이름', { max: 20 }); // 이름 한 칸만 — 회원가입 없음
  const clientId = str(body.clientId, '파일 정보', { min: 8, max: 120 });
  const width = int(body.width, '사진 크기', { min: 1, max: 20000 });
  const height = int(body.height, '사진 크기', { min: 1, max: 20000 });
  const hash = body.hash && /^[0-9a-f]{16}$/.test(body.hash) ? body.hash : null;
  const thumb = typeof body.thumbDataUrl === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(body.thumbDataUrl) && body.thumbDataUrl.length <= 300_000
    ? body.thumbDataUrl
    : null;

  // 가족(비회원) 참여자 — 기기마다 guest_key 하나
  let member = await projectMemberRepository.findGuest(project.id, guestKey);
  if (!member) {
    member = await projectMemberRepository.insert({
      project_id: project.id,
      user_id: null,
      display_name: uploaderName,
      role: 'contributor',
      guest_key: guestKey,
      joined_at: new Date().toISOString(),
    });
  } else if (member.display_name !== uploaderName) {
    member = await projectMemberRepository.update(member.id, { display_name: uploaderName });
  }

  // 이어 올리기: 이미 올라간 파일이면 다시 만들지 않는다
  const existing = await photoRepository.findByClientId(project.id, clientId);
  if (!existing) {
    const mineSoFar = (await photoRepository.findAllByProject(project.id)).filter((p) => p.member_id === member.id).length;
    if (mineSoFar >= INVITE_RULES.MAX_PER_PERSON) {
      throw new AppError(409, 'UPLOAD_LIMIT', `사진은 한 사람당 ${INVITE_RULES.MAX_PER_PERSON}장까지 올릴 수 있어요.`);
    }
  }
  if (existing) {
    const mine = await myUploads(project.id, guestKey);
    return { photo: toPhoto(existing), duplicate: existing.hidden_as_duplicate, lowRes: toPhoto(existing).lowRes, alreadyUploaded: true, myCount: mine.photos.length };
  }

  const photo = await photoRepository.insert({
    project_id: project.id,
    uploader_id: null,
    member_id: member.id,
    uploader_name: uploaderName,
    client_id: clientId,
    original_path: null, // TODO(Storage): 원본 업로드 경로 (지금은 썸네일만 받는다)
    restored_path: null,
    status: 'uploaded',
    width,
    height,
    hash,
    thumb_data_url: thumb,
    tone: Math.floor(Math.random() * 6),
    hidden_as_duplicate: false,
    selected: false,
    ...groupFromDate(body.takenAt),
  });

  const duplicate = await mergeIfDuplicate(project.id, photo);

  // 원본 보관 기간은 마지막 업로드부터 센다
  const setting = await storageSettingRepository.findByUser(project.owner_id);
  if (setting) await storageSettingRepository.update(setting.id, { retention_base_at: new Date().toISOString() });

  const mine = await myUploads(project.id, guestKey);
  const saved = await photoRepository.findById(photo.id);
  return {
    photo: toPhoto(saved),
    duplicate,
    lowRes: width * height < LOW_RES_PIXELS, // 크게 인쇄하면 흐릴 수 있어요 → 작은 칸에만 배치
    alreadyUploaded: false,
    myCount: mine.photos.length,
  };
}

// 다른 사람이 올린 사진은 지우지 못하고, 자기가 올린 것만 지울 수 있다
export async function deleteMyPhoto(token, photoId, guestKeyValue) {
  const { project } = await resolveToken(token);
  const guestKey = guestKeyOf(guestKeyValue);
  const member = await projectMemberRepository.findGuest(project.id, guestKey);
  const photo = await photoRepository.findById(photoId);
  if (!photo || photo.project_id !== project.id) {
    throw new AppError(404, 'PHOTO_NOT_FOUND', '사진을 찾을 수 없어요.');
  }
  if (!member || photo.member_id !== member.id) {
    throw new AppError(403, 'NOT_YOUR_PHOTO', '내가 올린 사진만 지울 수 있어요.');
  }

  // 중복 묶음 정리: 대표였다면 숨겨진 사진 하나를 대표로 올린다
  for (const group of await photoDuplicateRepository.findAllByProject(project.id)) {
    if (group.split_at) continue;
    if (group.representative_photo_id === photo.id) {
      const [next, ...rest] = group.merged_photo_ids;
      if (next) await photoRepository.update(next, { hidden_as_duplicate: false });
      await photoDuplicateRepository.update(group.id, rest.length
        ? { representative_photo_id: next, merged_photo_ids: rest }
        : { split_at: new Date().toISOString() });
    } else if (group.merged_photo_ids.includes(photo.id)) {
      const rest = group.merged_photo_ids.filter((id) => id !== photo.id);
      await photoDuplicateRepository.update(group.id, rest.length ? { merged_photo_ids: rest } : { split_at: new Date().toISOString() });
    }
  }
  await photoRepository.remove(photo.id);
  const mine = await myUploads(project.id, guestKey);
  return { id: photo.id, deleted: true, myCount: mine.photos.length };
}

// ── G-04 중복 합침 확인 ─────────────────────────────────────
export async function getDuplicates(userId, projectId) {
  const project = await getOwnedProject(userId, projectId);
  if (projectRepository.isDbProject(project)) return gatherAlbum.getDuplicates(project);
  const photos = new Map((await photoRepository.findAllByProject(project.id)).map((p) => [p.id, p]));
  const groups = (await photoDuplicateRepository.findAllByProject(project.id))
    .filter((g) => !g.split_at && photos.has(g.representative_photo_id))
    .map((g) => ({
      id: g.id,
      representative: toPhoto(photos.get(g.representative_photo_id)),
      merged: g.merged_photo_ids.filter((id) => photos.has(id)).map((id) => toPhoto(photos.get(id))),
      groupLabel: photos.get(g.representative_photo_id).group_label ?? null,
    }))
    .filter((g) => g.merged.length > 0);
  return {
    projectId: project.id,
    projectTitle: project.title,
    mergedCount: groups.reduce((s, g) => s + g.merged.length, 0),
    groups,
  };
}

// 잘못 합쳐졌으면 「따로 두기」 — 숨긴 사진을 다시 보이게 한다
export async function splitDuplicate(userId, projectId, groupId) {
  const project = await getOwnedProject(userId, projectId);
  if (projectRepository.isDbProject(project)) return gatherAlbum.splitDuplicate();
  const group = await photoDuplicateRepository.findById(groupId);
  if (!group || group.project_id !== project.id || group.split_at) {
    throw new AppError(404, 'DUPLICATE_NOT_FOUND', '합쳐진 사진 묶음을 찾을 수 없어요.');
  }
  for (const id of group.merged_photo_ids) {
    await photoRepository.update(id, { hidden_as_duplicate: false });
  }
  await photoDuplicateRepository.update(group.id, { split_at: new Date().toISOString() });
  return getDuplicates(userId, projectId);
}
