// 가족과 함께 모으기(G-01 ~ G-04) — 실제 DB 프로젝트는 사진첩 파트의 데이터를 그대로 쓴다.
//
//   만들기 › 사진첩 › 「가족과 함께 사진 모으기」와 내 기록 › 「함께 모으기」는 같은 기능이다.
//   사진 · 참여자 · 초대 링크는 사진첩 파트가 저장한다 (photos · project_members · invite_links, Storage album-photos).
//   여기서는 그 데이터를 내 기록 화면 모양으로 보여주고, 초대 링크 만들기 · 회수는 사진첩 서비스를 그대로 부른다.
//   → 어느 화면에서 만들든 같은 링크(/join/:token), 같은 규칙(7일 · 한 사람 50장), 같은 사진.
//
//   시연 데이터 프로젝트는 지금처럼 gather.service 가 처리한다.
import * as albumRepository from '../repositories/album.repository.js';
import { AppError } from '../utils/AppError.js';
import * as albumService from './album.service.js';

const COLLECTABLE = ['draft', 'collecting'];
const ALBUM_INVITE_DAYS = 7; // album.service INVITE_DAYS 와 같다

async function signed(photo) {
  if (!photo?.original_bucket || !photo?.original_path) return null;
  return albumRepository.signedUrl(photo.original_bucket, photo.original_path);
}

// 똑같은 파일(sha256)이 여러 번 올라온 것 = 중복 (첫 장만 쓴다)
function duplicateGroups(photos) {
  const bySha = new Map();
  for (const p of photos) {
    if (!p.sha256) continue;
    if (!bySha.has(p.sha256)) bySha.set(p.sha256, []);
    bySha.get(p.sha256).push(p);
  }
  return [...bySha.values()].filter((list) => list.length > 1);
}

const uploaderOf = (p) => p.contributor_name ?? (p.uploaded_by_member_id ? '함께하는 사람' : '나');

async function toPhoto(p) {
  return {
    id: p.id,
    tone: 0,
    thumbUrl: await signed(p),
    width: p.width,
    height: p.height,
    uploaderName: uploaderOf(p),
    lowRes: Boolean(p.width && p.height && p.width * p.height < 1200 * 900),
    createdAt: p.created_at,
  };
}

// G-01 수집 현황 (gather.service getSummary 와 같은 모양)
export async function getSummary(project) {
  const [photos, members, invite] = await Promise.all([
    albumRepository.listPhotos(project.id),
    albumRepository.listContributors(project.id),
    albumRepository.findActiveInvite(project.id),
  ]);
  const dupExtra = new Set(duplicateGroups(photos).flatMap((list) => list.slice(1).map((p) => p.id)));
  const usable = photos.filter((p) => !dupExtra.has(p.id));

  // 가족별 사진 수는 사진에서 직접 센다 (초대로 들어온 가족 = contributor, 나머지는 내가 올린 사진)
  const byMember = new Map();
  for (const p of photos) {
    if (p.uploaded_by_member_id) byMember.set(p.uploaded_by_member_id, (byMember.get(p.uploaded_by_member_id) ?? 0) + 1);
  }
  const family = members.map((m) => ({
    memberId: m.id,
    name: m.display_name,
    isOwner: false,
    count: byMember.get(m.id) ?? 0,
    joinedAt: m.joined_at,
  }));
  const familyTotal = family.reduce((sum, m) => sum + m.count, 0);
  const contributors = [
    { memberId: 'owner', name: '나', isOwner: true, count: photos.length - familyTotal, joinedAt: project.created_at },
    ...family,
  ].sort((a, b) => b.count - a.count);

  // 같은 날끼리 — 촬영일(taken_on)이 없으면 「날짜 모름」
  const groups = new Map();
  for (const p of photos) {
    const key = p.taken_on ? `d-${p.taken_on}` : 'unknown';
    if (!groups.has(key)) {
      const [y, m, d] = (p.taken_on ?? '').split('-');
      groups.set(key, {
        key,
        label: p.taken_on ? `${y}년 ${Number(m)}월 ${Number(d)}일` : '날짜 모름',
        yearLabel: p.taken_on ? `${y}년` : null,
        count: 0,
        mergedCount: 0,
        tone: 0,
        coverPhoto: null,
      });
    }
    const g = groups.get(key);
    if (dupExtra.has(p.id)) g.mergedCount += 1;
    else {
      g.count += 1;
      g.coverPhoto ??= p;
    }
  }
  const groupList = await Promise.all(
    [...groups.values()].map(async ({ coverPhoto, ...g }) => ({ ...g, cover: await signed(coverPhoto) })),
  );

  const active = invite && new Date(invite.expires_at) > new Date();
  return {
    project: { id: project.id, title: project.title, status: project.status, canCollect: COLLECTABLE.includes(project.status) },
    source: 'album', // 사진첩 데이터 — 링크 원문은 만든 기기에만 있다 (프론트가 기억해 둔다)
    totals: {
      uploaded: photos.length,
      merged: dupExtra.size,
      usable: usable.length,
      selected: usable.filter((p) => p.selection_status === 'included').length,
    },
    familyCount: members.length + 1,
    contributors,
    groups: groupList.sort((a, b) => (a.key === 'unknown') - (b.key === 'unknown') || (a.yearLabel ?? '').localeCompare(b.yearLabel ?? '')),
    invite: active
      ? { token: null, path: null, expiresAt: invite.expires_at, active: true, maxPerPerson: invite.max_uploads ?? null }
      : null,
    invites: [],
    expireDayOptions: [ALBUM_INVITE_DAYS],
    manageTo: '/album/shared/status', // 사진첩 화면에서 더 자세히
  };
}

// 공동 보관함용 — 사진첩 사진(내가 올린 사진 + 초대 링크로 가족이 보내 준 사진)을 한 번에 돌려준다.
export async function listVaultPhotos(userId) {
  const [photos, kept] = await Promise.all([
    albumRepository.listAlbumPhotosByUser(userId),
    albumRepository.listVaultPhotosByUser(userId), // 사진첩을 지우면서 보관함에 남겨 둔 사진
  ]);
  const rows = [
    ...photos.map((p) => ({ id: p.id, bucket: p.original_bucket, path: p.original_path, name: p.source_method === 'shared' ? (p.contributor_name ?? '함께하는 사람') : null, title: p.projects?.title, at: p.created_at, media: p.photo_media ?? [] })),
    ...kept.map((p) => ({ id: p.id, bucket: p.bucket, path: p.path, name: p.contributor_name, title: p.album_title, at: p.uploaded_at, media: p.album_vault_media ?? [] })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const items = await Promise.all(rows.map(async (p) => ({
    id: p.id,
    url: await albumRepository.signedUrl(p.bucket, p.path),
    mine: !p.name,
    contributorName: p.name ?? '나',
    albumTitle: p.title ?? null,
    createdAt: p.at,
    // 사진에 붙은 녹음 · 영상
    media: await Promise.all(p.media.map(async (m) => ({
      id: m.id, kind: m.kind, url: await albumRepository.signedUrl(m.bucket, m.path), durationSeconds: m.duration_seconds ?? null,
    }))),
  })));
  const contributors = new Set(items.filter((item) => !item.mine).map((item) => item.contributorName));
  const mineCount = items.filter((item) => item.mine).length;
  return { total: items.length, mineCount, contributorCount: contributors.size, items };
}

// G-02 초대 링크 — 사진첩 서비스로 만든다 (이전 링크는 회수된다)
export async function createInvite(userId, project) {
  if (!COLLECTABLE.includes(project.status)) {
    throw new AppError(409, 'GATHER_CLOSED', '제작이 시작된 프로젝트에는 사진을 더 모을 수 없어요.');
  }
  const { token, expiresAt, maxPerPerson } = await albumService.createInvite({ id: userId }, project.id);
  return { token, path: `/join/${encodeURIComponent(token)}`, expiresAt, active: true, maxPerPerson };
}

export async function revokeInvite(project) {
  await albumRepository.revokeActiveInvites(project.id);
  return { active: false };
}

// G-04 중복 — 똑같은 파일이 여러 번 올라온 것. 정리(지우기 · 고르기)는 사진첩 화면에서 한다.
export async function getDuplicates(project) {
  const photos = await albumRepository.listPhotos(project.id);
  const groups = await Promise.all(
    duplicateGroups(photos).map(async ([rep, ...rest]) => ({
      id: rep.sha256,
      representative: await toPhoto(rep),
      merged: await Promise.all(rest.map(toPhoto)),
      groupLabel: rep.taken_on ?? null,
    })),
  );
  return {
    projectId: project.id,
    projectTitle: project.title,
    mergedCount: groups.reduce((s, g) => s + g.merged.length, 0),
    groups,
    source: 'album',
    manageTo: '/album/duplicates',
  };
}

export function splitDuplicate() {
  throw new AppError(409, 'MANAGE_IN_ALBUM', '사진첩 「중복 사진 확인하기」에서 정리할 수 있어요.');
}
