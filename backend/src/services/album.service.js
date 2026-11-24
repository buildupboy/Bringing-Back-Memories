// 사진첩 저장 로직. 모든 함수는 로그인 사용자의 소유 여부를 먼저 확인한다.
import { createHash, randomUUID } from 'node:crypto';
import * as repo from '../repositories/album.repository.js';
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
  return repo.createAlbumProject({
    userId: user.id, title, albumType, intakeType, restoreScope, displayName: text(body.displayName, 30) || '나',
  });
}

export async function getAlbum(user, projectId) {
  const project = await ownedProject(user.id, projectId);
  const photos = await repo.listPhotos(projectId);
  return { project, photos: await Promise.all(photos.map(withUrls)) };
}

// 새로 시작할 때 서버에 남은 작성 중 사진첩을 정리한다. 작성 중(draft)인 사진첩만 지울 수 있다.
export async function deleteAlbum(user, projectId) {
  const project = await ownedProject(user.id, projectId);
  if (project.status !== 'draft') throw new AppError(409, 'ALBUM_NOT_DRAFT', '이미 진행 중인 사진첩은 지울 수 없어요.');
  const photos = await repo.listPhotos(projectId);
  await repo.deleteProject(projectId);
  const objects = photos.flatMap((photo) => [
    { bucket: photo.original_bucket, path: photo.original_path },
    ...(photo.photo_media || []).map((item) => ({ bucket: item.bucket, path: item.path })),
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

const RESTORE_OPTIONS = new Set(['color', 'scratch', 'face', 'resolution']);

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
