// 사진첩 저장 로직. 모든 함수는 로그인 사용자의 소유 여부를 먼저 확인한다.
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import * as repo from '../repositories/album.repository.js';
import * as bookSpecRepository from '../repositories/book_spec.repository.js';
import { PAPER_CODE, SIZE_CODE } from './albumPricing.js';
import { canRestoreMime, isRestoreConfigured, restoreImage } from './ai/restore.js';
import { AppError } from '../utils/AppError.js';

const IMAGE_EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif' };
const AUDIO_EXT = { 'audio/webm': 'webm', 'video/webm': 'webm', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/wav': 'wav' };
const VIDEO_EXT = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/ogg': 'ogg' };
const SELECTION = new Set(['collected', 'included', 'excluded']);
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const baseMime = (mime = '') => mime.split(';')[0].trim().toLowerCase();
const text = (value, max) => (value === undefined ? undefined : String(value ?? '').trim().slice(0, max) || null);
const intOrNull = (value) => { const n = Math.round(Number(value)); return Number.isFinite(n) && n > 0 ? n : null; };

async function ownedProject(userId, projectId) {
  const project = await repo.findOwnedProject(userId, projectId);
  if (!project) throw new AppError(404, 'PROJECT_NOT_FOUND', '사진첩을 찾을 수 없어요.');
  return project;
}

async function ownedPhoto(userId, photoId) {
  const photo = await repo.findOwnedPhoto(userId, photoId);
  if (!photo) throw new AppError(404, 'PHOTO_NOT_FOUND', '사진을 찾을 수 없어요.');
  return photo;
}

async function withUrls(photo) {
  const { photo_media: media = [], projects, ...rest } = photo;
  return {
    ...rest,
    url: await repo.signedUrl(photo.original_bucket, photo.original_path),
    media: await Promise.all(media.map(async (item) => ({ ...item, url: await repo.signedUrl(item.bucket, item.path) }))),
  };
}

export async function createAlbum(user, body) {
  const albumType = body.albumType === 'recurring' ? 'recurring' : 'once';
  const intakeType = body.intakeType === 'pickup' ? 'pickup' : 'mobile';
  const restoreScope = ['none', 'basic', 'expert'].includes(body.restoreScope) ? body.restoreScope : 'basic';
  const title = text(body.title, 60) || '우리 가족의 사진첩';
  await repo.ensureAppUser(user.id, user.email);
  return repo.createAlbumProject({
    userId: user.id, title, albumType, intakeType, restoreScope, displayName: text(body.displayName, 30) || '나',
  });
}

// 사진첩 화면에서 정한 크기 · 용지 · 쪽수를 저장한다. 요금(쪽수 추가 · 용지)은 이 값으로 서버가 계산한다.
export async function saveSpec(user, projectId, body = {}) {
  await ownedProject(user.id, projectId);
  const pageCount = intOrNull(body.pageCount);
  if (!pageCount || pageCount > 500) throw new AppError(400, 'INVALID_INPUT', '내지 페이지 수는 1~500 사이로 보내 주세요.');
  const paper = PAPER_CODE[body.paper];
  const size = SIZE_CODE[body.size];
  if (!paper) throw new AppError(400, 'INVALID_INPUT', '용지 종류가 올바르지 않아요.');
  if (!size) throw new AppError(400, 'INVALID_INPUT', '앨범 크기가 올바르지 않아요.');
  const saved = await bookSpecRepository.upsertSpec(projectId, { size, paper, page_count: pageCount, cover_title: text(body.coverTitle, 60) || null });
  return { pageCount: saved.page_count, paper: saved.paper };
}

// 내 사진첩 목록: 사진이 한 장 이상 있는 것만 { id, title, status, albumType, photoCount, createdAt }
export async function listAlbums(user) {
  const rows = await repo.listOwnedAlbums(user.id);
  return {
    albums: rows
      .map((row) => ({ id: row.id, title: row.title, status: row.status, albumType: row.photo_albums?.album_type ?? row.photo_albums?.[0]?.album_type ?? 'once', photoCount: row.photos?.[0]?.count ?? 0, createdAt: row.created_at }))
      .filter((album) => album.photoCount > 0),
  };
}

export async function getAlbum(user, projectId) {
  const project = await ownedProject(user.id, projectId);
  const photos = await repo.listPhotos(projectId);
  return { project, photos: await Promise.all(photos.map(withUrls)) };
}

// 새로 시작할 때 서버에 남은 작성 중 사진첩을 정리한다. 작성 중(draft)인 사진첩만 지울 수 있다.
//   keepVaultPhotos: 내가 올린 사진 · 초대 링크로 가족이 올린 사진을 공동 보관함에 남긴다 (사진 · 녹음 · 영상 파일은 지우지 않고 album_vault_photos · album_vault_media 로 옮긴다).
export async function deleteAlbum(user, projectId, { keepVaultPhotos = false } = {}) {
  const project = await ownedProject(user.id, projectId);
  if (project.status !== 'draft') throw new AppError(409, 'ALBUM_NOT_DRAFT', '이미 진행 중인 사진첩은 지울 수 없어요.');
  const photos = await repo.listPhotos(projectId);
  const kept = keepVaultPhotos ? photos.filter((photo) => photo.original_path) : [];
  const vaultIds = new Map(kept.map((photo) => [photo.id, randomUUID()])); // 녹음 · 영상을 이어 붙이려고 id 를 미리 정한다
  const saved = await repo.insertVaultPhotos(kept.map((photo) => ({
    id: vaultIds.get(photo.id), user_id: user.id, bucket: photo.original_bucket, path: photo.original_path,
    contributor_name: photo.source_method === 'shared' ? (photo.contributor_name ?? '함께하는 사람') : null, album_title: project.title ?? null, uploaded_at: photo.created_at,
  })));
  try {
    // 사진에 붙은 녹음 · 영상도 함께 남긴다
    await repo.insertVaultMedia(kept.flatMap((photo) => (photo.photo_media || []).map((item) => ({
      vault_photo_id: vaultIds.get(photo.id), kind: item.kind, bucket: item.bucket, path: item.path,
      file_name: item.file_name ?? null, mime_type: item.mime_type ?? null, file_size: item.file_size ?? null,
      duration_seconds: item.duration_seconds ?? null, transcript_text: item.transcript_text ?? null,
    }))));
    await repo.deleteProject(projectId);
  } catch (error) {
    await repo.deleteVaultPhotos(saved.map((row) => row.id)); // 사진첩이 그대로면 보관함에 옮긴 것도 되돌린다
    throw error;
  }
  const keptIds = new Set(kept.map((photo) => photo.id));
  const objects = photos.flatMap((photo) => [
    ...(keptIds.has(photo.id) ? [] : [{ bucket: photo.original_bucket, path: photo.original_path }]),
    ...(keptIds.has(photo.id) ? [] : (photo.photo_media || []).map((item) => ({ bucket: item.bucket, path: item.path }))),
  ]);
  await Promise.allSettled(objects.map((item) => repo.removeObject(item.bucket, item.path))); // 파일 정리는 실패해도 사진첩 삭제는 유지한다.
}

export async function uploadPhoto(user, projectId, buffer, mime, meta) {
  const type = baseMime(mime);
  const ext = IMAGE_EXT[type];
  if (!ext) throw new AppError(400, 'UNSUPPORTED_IMAGE', '지원하지 않는 이미지 형식이에요.');
  if (!Buffer.isBuffer(buffer) || !buffer.length) throw new AppError(400, 'EMPTY_FILE', '빈 파일은 추가할 수 없어요.');
  await ownedProject(user.id, projectId);
  const memberId = await repo.findOwnerMemberId(projectId, user.id);
  if (!memberId) throw new AppError(409, 'MEMBER_NOT_FOUND', '사진첩 참여자 정보가 없어요.');

  const path = `${user.id}/${projectId}/${randomUUID()}.${ext}`;
  await repo.uploadObject('album-photos', path, buffer, type);
  try {
    const photo = await repo.insertPhoto({
      project_id: projectId, uploaded_by_member_id: memberId, original_bucket: 'album-photos', original_path: path,
      file_name: text(meta.fileName, 200) || `photo.${ext}`, mime_type: type, file_size: buffer.length,
      width: intOrNull(meta.width), height: intOrNull(meta.height),
      sha256: createHash('sha256').update(buffer).digest('hex'), source_method: 'upload', origin: 'upload',
    });
    return withUrls(photo);
  } catch (error) {
    await repo.removeObject('album-photos', path); // DB 저장 실패 시 파일이 남지 않게 정리
    throw error;
  }
}

export async function updatePhoto(user, photoId, body) {
  await ownedPhoto(user.id, photoId);
  const patch = {};
  if ('title' in body) patch.title = text(body.title, 100);
  if ('place' in body) patch.place = text(body.place, 100);
  if ('people' in body) patch.people_text = text(body.people, 100);
  if ('takenOn' in body) {
    if (body.takenOn && !DATE.test(body.takenOn)) throw new AppError(400, 'INVALID_DATE', '날짜 형식은 YYYY-MM-DD 이어야 해요.');
    patch.taken_on = body.takenOn || null;
  }
  if ('selectionStatus' in body) {
    if (!SELECTION.has(body.selectionStatus)) throw new AppError(400, 'INVALID_STATUS', '사진 선택 상태가 올바르지 않아요.');
    patch.selection_status = body.selectionStatus;
  }
  if ('sortOrder' in body) patch.sort_order = Number.isInteger(body.sortOrder) ? body.sortOrder : null;
  if (!Object.keys(patch).length) throw new AppError(400, 'NOTHING_TO_UPDATE', '바꿀 내용이 없어요.');
  return repo.updatePhoto(photoId, patch);
}

// 목소리(voice) 또는 동영상(video)을 사진에 연결한다. 동영상은 사진당 1개라 다시 올리면 교체된다.
export async function addMedia(user, photoId, kind, buffer, mime, meta) {
  if (!['voice', 'video'].includes(kind)) throw new AppError(400, 'INVALID_KIND', '미디어 종류는 voice 또는 video 이어야 해요.');
  const type = baseMime(mime);
  const ext = (kind === 'voice' ? AUDIO_EXT : VIDEO_EXT)[type];
  if (!ext) throw new AppError(400, 'UNSUPPORTED_MEDIA', '지원하지 않는 파일 형식이에요.');
  if (!Buffer.isBuffer(buffer) || !buffer.length) throw new AppError(400, 'EMPTY_FILE', '빈 파일은 추가할 수 없어요.');
  const photo = await ownedPhoto(user.id, photoId);

  const bucket = kind === 'voice' ? 'album-audio' : 'album-video';
  const path = `${user.id}/${photo.project_id}/${randomUUID()}.${ext}`;
  await repo.uploadObject(bucket, path, buffer, type);
  try {
    if (kind === 'video') {
      for (const old of await repo.findPhotoMedia(photoId, 'video')) {
        await repo.deletePhotoMedia(old.id);
        await repo.removeObject(old.bucket, old.path);
      }
    }
    const duration = Number(meta.duration);
    const media = await repo.insertPhotoMedia({
      photo_id: photoId, kind, bucket, path, file_name: text(meta.fileName, 200), mime_type: type, file_size: buffer.length,
      duration_seconds: Number.isFinite(duration) && duration >= 0 ? duration : null, question_key: text(meta.questionKey, 50),
    });
    return { ...media, url: await repo.signedUrl(bucket, path) };
  } catch (error) {
    await repo.removeObject(bucket, path);
    throw error;
  }
}

// QR 을 찍었을 때: 로그인 없이 미디어 id 로 재생 주소(임시 열람 url)를 돌려준다.
export async function getPlayMedia(mediaId) {
  const media = await repo.findMediaForPlay(mediaId);
  if (!media) throw new AppError(404, 'MEDIA_NOT_FOUND', '연결된 목소리나 동영상을 찾을 수 없어요.');
  return {
    kind: media.kind, title: media.photos?.title || media.photos?.file_name || '', duration: media.duration_seconds,
    url: await repo.signedUrl(media.bucket, media.path),
  };
}

const RESTORE_OPTIONS =new Set(['color', 'scratch', 'face', 'resolution']);

// 복원 "요청"만 접수한다. 실제 AI 복원과 전문가 검수는 제작 신청 이후 운영 단계에서 진행된다.
export async function requestRestore(user, projectId, body) {
  await ownedProject(user.id, projectId);
  const photoIds = [...new Set(Array.isArray(body.photoIds) ? body.photoIds.filter((id) => typeof id === 'string') : [])];
  if (!photoIds.length) throw new AppError(400, 'PHOTOS_REQUIRED', '복원할 사진을 선택해 주세요.');
  if (photoIds.length > 500) throw new AppError(400, 'TOO_MANY_PHOTOS', '한 번에 요청할 수 있는 사진은 500장까지예요.');
  const options = (Array.isArray(body.options) ? body.options : []).filter((item) => RESTORE_OPTIONS.has(item));
  const found = await repo.findPhotosInProject(projectId, photoIds);
  if (found.length !== photoIds.length) throw new AppError(400, 'PHOTO_NOT_IN_ALBUM', '이 사진첩에 없는 사진이 포함돼 있어요.');
  const job = await repo.replaceRestoreRequest(projectId, photoIds, { options });
  return { jobId: job.id, requested: photoIds.length };
}

// ── 실제 AI 복원 ────────────────────────────────────────────────────────────
// 사진 1장당 무료로 성공할 수 있는 복원은 1회. 실패한 시도는 횟수에 세지 않아 무료로 다시 할 수 있고,
// 성공한 뒤 다시 복원하려면 추가 횟수(restore_extra_attempts)를 사야 한다. 추가 횟수는 주문 금액(restore_retry)에 더해진다.
export const FREE_RESTORE_ATTEMPTS = 1;
const MAX_RESTORE_PHOTOS = 100;
const RESTORE_CONCURRENCY = 2;
const allowedAttempts = (photo) => FREE_RESTORE_ATTEMPTS + (photo.restore_extra_attempts ?? 0);

// AI 복원을 시작한다. 작업은 백그라운드에서 진행되고, 진행 상황은 getRestoreState 로 조회한다.
// 서버가 재시작되면 진행 중이던 작업은 멈춘다(상태가 queued/running 으로 남는다) — 운영 단계에서 재큐잉이 필요하다.
export async function startRestore(user, projectId, body = {}) {
  await ownedProject(user.id, projectId);
  if (!isRestoreConfigured()) throw new AppError(503, 'RESTORE_NOT_CONFIGURED', 'AI 복원을 아직 사용할 수 없어요.');
  const photoIds = [...new Set(Array.isArray(body.photoIds) ? body.photoIds.filter((id) => typeof id === 'string') : [])];
  if (!photoIds.length) throw new AppError(400, 'PHOTOS_REQUIRED', '복원할 사진을 선택해 주세요.');
  if (photoIds.length > MAX_RESTORE_PHOTOS) throw new AppError(400, 'TOO_MANY_PHOTOS', `한 번에 복원할 수 있는 사진은 ${MAX_RESTORE_PHOTOS}장까지예요.`);
  const options = (Array.isArray(body.options) ? body.options : []).filter((item) => RESTORE_OPTIONS.has(item));
  if (!options.length) throw new AppError(400, 'RESTORE_OPTION_REQUIRED', '복원 옵션을 선택해 주세요.');

  const photos = await repo.findPhotosForRestore(projectId, photoIds);
  if (photos.length !== photoIds.length) throw new AppError(400, 'PHOTO_NOT_IN_ALBUM', '이 사진첩에 없는 사진이 포함돼 있어요.');
  if (photos.some((photo) => !canRestoreMime(photo.mime_type))) throw new AppError(400, 'UNSUPPORTED_IMAGE', 'JPG · PNG · WEBP 사진만 복원할 수 있어요.');
  // 이미 복원에 성공해 횟수를 다 쓴 사진은, 사용자가 추가 요금에 동의했을 때(paidRetry)만 다시 복원한다.
  const exhausted = photos.filter((photo) => (photo.restore_attempts ?? 0) >= allowedAttempts(photo));
  if (exhausted.length && body.paidRetry !== true) {
    throw new AppError(402, 'RESTORE_PAYMENT_REQUIRED', '이미 복원한 사진이에요. 다시 복원하려면 추가 요금이 필요해요.');
  }
  if (await repo.findActiveRestoreJob(projectId)) throw new AppError(409, 'RESTORE_IN_PROGRESS', '이미 복원이 진행 중이에요. 끝난 뒤 다시 시도해 주세요.');
  for (const photo of exhausted) await repo.setPhotoExtraAttempts(photo.id, (photo.restore_extra_attempts ?? 0) + 1); // 요금은 주문 금액에 더해진다

  const { job, results } = await repo.createRestoreRun(projectId, photoIds, { options });
  processRestoreRun({ userId: user.id, projectId, job, results, photos, options })
    .catch((error) => console.error('[album.service] restore run', error?.message));
  return { jobId: job.id, requested: photoIds.length, status: 'queued' };
}

async function processRestoreRun({ userId, projectId, job, results, photos, options }) {
  await repo.updateRestoreJob(job.id, { status: 'running', started_at: new Date().toISOString() });
  const byId = new Map(photos.map((photo) => [photo.id, photo]));
  let completed = 0;
  let failed = 0;
  const queue = [...results];

  const worker = async () => {
    for (let result = queue.shift(); result; result = queue.shift()) {
      const photo = byId.get(result.photo_id);
      await repo.updateRestoreResult(result.id, { status: 'processing' });
      try {
        const original = await repo.downloadObject(photo.original_bucket, photo.original_path);
        const restored = await restoreImage(original, photo.mime_type, options);
        const path = `${userId}/${projectId}/restored/${randomUUID()}.png`;
        await repo.uploadObject('album-photos', path, restored.buffer, restored.mime);
        await repo.updateRestoreResult(result.id, { status: 'completed', restored_bucket: 'album-photos', restored_path: path, completed_at: new Date().toISOString() });
        await repo.setPhotoAttempts(photo.id, (photo.restore_attempts ?? 0) + 1); // 성공한 복원만 횟수에 센다
        completed += 1;
      } catch (error) {
        console.error('[album.service] restore photo', error?.code ?? '', error?.detail ?? '', error?.message ?? '');
        failed += 1;
        await repo.updateRestoreResult(result.id, { status: 'failed', error_code: String(error?.detail ?? error?.code ?? 'RESTORE_FAILED').slice(0, 60) }).catch(() => {});
      }
      await repo.updateRestoreJob(job.id, { completed_count: completed }).catch(() => {});
    }
  };
  await Promise.all(Array.from({ length: Math.min(RESTORE_CONCURRENCY, results.length) }, worker));
  await repo.updateRestoreJob(job.id, { status: completed ? 'done' : 'failed', completed_count: completed, finished_at: new Date().toISOString(), ...(failed && { error_code: 'PARTIAL_FAILURE' }) });
}

// 사진별 복원 상태 · 결과(임시 열람 주소) · 남은 무료 횟수
export async function getRestoreState(user, projectId) {
  await ownedProject(user.id, projectId);
  const { results, photos } = await repo.listRestoreState(projectId);
  const latest = new Map();
  for (const result of results) if (!latest.has(result.photo_id)) latest.set(result.photo_id, result); // 최신순이라 처음 만난 것이 최신
  const items = await Promise.all(photos.filter((photo) => latest.has(photo.id)).map(async (photo) => {
    const result = latest.get(photo.id);
    const done = results.find((item) => item.photo_id === photo.id && item.status === 'completed'); // 재생성이 실패해도 직전 성공본을 보여 준다
    return {
      photoId: photo.id,
      status: result.status,
      errorCode: result.error_code ?? null,
      restoredUrl: done ? await repo.signedUrl(done.restored_bucket, done.restored_path) : null,
      attempts: photo.restore_attempts, allowedAttempts: allowedAttempts(photo),
      remainingAttempts: Math.max(0, allowedAttempts(photo) - photo.restore_attempts),
      expert: photo.expert_restore,
    };
  }));
  const active = items.some((item) => item.status === 'requested' || item.status === 'processing');
  const extraAttempts = photos.reduce((sum, photo) => sum + (photo.restore_extra_attempts ?? 0), 0);
  return { items, active, freeAttempts: FREE_RESTORE_ATTEMPTS, extraAttempts };
}

// "AI 복원한 사진을 전문가 복원도 진행할까요?" 의 답. yes 면 복원이 끝난 사진 전부에 전문가 복원을 신청한다(사진당 요금).
export async function setExpertRestore(user, projectId, body = {}) {
  await ownedProject(user.id, projectId);
  if (typeof body.expert !== 'boolean') throw new AppError(400, 'INVALID_INPUT', 'expert 값은 true 또는 false 여야 해요.');
  const { results } = await repo.listRestoreState(projectId);
  const restoredIds = [...new Set(results.filter((item) => item.status === 'completed').map((item) => item.photo_id))];
  if (body.expert && !restoredIds.length) throw new AppError(400, 'NO_RESTORED_PHOTOS', 'AI 복원이 끝난 사진이 없어요.');
  await repo.setExpertRestore(projectId, body.expert ? restoredIds : null, body.expert);
  await repo.setRestoreScope(projectId, body.expert ? 'expert' : 'basic');
  return { expert: body.expert, photoCount: body.expert ? restoredIds.length : 0 };
}

export async function deletePhoto(user, photoId) {
  const photo = await ownedPhoto(user.id, photoId);
  const media = await repo.listMediaPaths(photoId);
  await repo.deletePhoto(photoId);
  await repo.removeObject(photo.original_bucket, photo.original_path);
  await Promise.all(media.map((item) => repo.removeObject(item.bucket, item.path)));
}

export async function removeMedia(user, mediaId) {
  const media = await repo.findOwnedMedia(user.id, mediaId);
  if (!media) throw new AppError(404, 'MEDIA_NOT_FOUND', '연결한 파일을 찾을 수 없어요.');
  await repo.deletePhotoMedia(mediaId);
  await repo.removeObject(media.bucket, media.path);
}

// ── 가족 초대: 로그인 없이 이름만 쓰고 사진을 올린다 ─────────────────────────
const INVITE_DAYS = 7; // 초대 주소 유효 기간
const INVITE_MAX_PER_PERSON = 50; // 참여자 1명당 올릴 수 있는 사진 수
const hashToken = (token) => createHash('sha256').update(String(token)).digest('hex');

export async function createInvite(user, projectId) {
  await ownedProject(user.id, projectId);
  await repo.revokeActiveInvites(projectId); // 새 주소를 만들면 이전 주소는 쓸 수 없다.
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000).toISOString();
  await repo.insertInvite({
    project_id: projectId, purpose: 'collect', token_hash: hashToken(token), created_by: user.id,
    status: 'active', expires_at: expiresAt, max_uploads: INVITE_MAX_PER_PERSON,
  });
  return { token, expiresAt, maxPerPerson: INVITE_MAX_PER_PERSON };
}

// 토큰으로 유효한 초대를 찾는다. 없는 주소는 404, 취소·만료된 주소는 410 으로 안내한다.
async function activeInvite(token) {
  const valid = typeof token === 'string' && token.length >= 20 && token.length <= 100;
  const invite = valid ? await repo.findInviteByHash(hashToken(token)) : null;
  if (!invite || !invite.projects) throw new AppError(404, 'INVITE_NOT_FOUND', '초대 주소를 찾을 수 없어요.');
  if (invite.status !== 'active' || invite.revoked_at || new Date(invite.expires_at) <= new Date()) {
    throw new AppError(410, 'INVITE_EXPIRED', '초대 주소가 만료되었거나 취소되었어요. 초대한 사람에게 새 주소를 받아 주세요.');
  }
  return invite;
}

export async function getInviteInfo(token) {
  const invite = await activeInvite(token);
  return { albumTitle: invite.projects.title, expiresAt: invite.expires_at, maxPerPerson: invite.max_uploads ?? INVITE_MAX_PER_PERSON };
}

export async function guestUpload(token, buffer, mime, meta) {
  const invite = await activeInvite(token);
  const type = baseMime(mime);
  const ext = IMAGE_EXT[type];
  if (!ext) throw new AppError(400, 'UNSUPPORTED_IMAGE', '지원하지 않는 이미지 형식이에요.');
  if (!Buffer.isBuffer(buffer) || !buffer.length) throw new AppError(400, 'EMPTY_FILE', '빈 파일은 올릴 수 없어요.');

  let member = meta.memberId ? await repo.findGuestMember(meta.memberId, invite.id) : null;
  if (meta.memberId && !member) throw new AppError(403, 'MEMBER_NOT_FOUND', '참여 정보를 찾을 수 없어요. 처음부터 다시 시도해 주세요.');
  if (!member) {
    const name = text(meta.guestName, 20);
    if (!name) throw new AppError(400, 'NAME_REQUIRED', '이름을 입력해 주세요.');
    member = await repo.insertGuestMember({ projectId: invite.project_id, inviteLinkId: invite.id, displayName: name });
  }
  const limit = invite.max_uploads ?? INVITE_MAX_PER_PERSON;
  const count = await repo.countMemberPhotos(member.id);
  if (count >= limit) throw new AppError(409, 'UPLOAD_LIMIT', `사진은 한 사람당 ${limit}장까지 올릴 수 있어요.`);

  const path = `${invite.projects.user_id}/${invite.project_id}/${randomUUID()}.${ext}`;
  await repo.uploadObject('album-photos', path, buffer, type);
  try {
    await repo.insertPhoto({
      project_id: invite.project_id, uploaded_by_member_id: member.id, contributor_name: member.display_name,
      original_bucket: 'album-photos', original_path: path,
      file_name: text(meta.fileName, 200) || `photo.${ext}`, mime_type: type, file_size: buffer.length,
      width: intOrNull(meta.width), height: intOrNull(meta.height),
      sha256: createHash('sha256').update(buffer).digest('hex'), source_method: 'shared', origin: 'upload', category: 'family',
    });
  } catch (error) {
    await repo.removeObject('album-photos', path);
    throw error;
  }
  const total = await repo.countMemberPhotos(member.id); // 동시에 여러 장이 올라와도 실제 개수로 맞춘다.
  await repo.setMemberPhotoCount(member.id, total);
  return { memberId: member.id, name: member.display_name, count: total, limit, remaining: Math.max(0, limit - total) };
}

// 내 사진첩의 수집 현황: 초대 주소 상태와 참여자별 사진 수
export async function getContributors(user, projectId) {
  await ownedProject(user.id, projectId);
  const [members, invite] = await Promise.all([repo.listContributors(projectId), repo.findActiveInvite(projectId)]);
  const active = invite && new Date(invite.expires_at) > new Date() ? { expiresAt: invite.expires_at, maxPerPerson: invite.max_uploads } : null;
  return { contributors: members.map((item) => ({ id: item.id, name: item.display_name, photoCount: item.photo_count })), invite: active };
}
