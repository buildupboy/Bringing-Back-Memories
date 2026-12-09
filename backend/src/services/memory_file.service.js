import { createHash } from 'node:crypto';
import { supabase } from '../lib/supabase.js';
import { AppError } from '../utils/AppError.js';
import * as repository from '../repositories/memory_file.repository.js';
import { trackFileOperation } from './memory_file_operation.service.js';

// Accept UUIDs from the first upload implementation and content hashes for new files.
const idPattern = /^(?:[0-9a-f]{64}|[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i;
const typePattern = /^(image|audio|video)\/[a-z0-9.+-]+$|^application\/octet-stream$/i;

// Storage can report an existing object as HTTP 400 with this specific code.
export function isExistingObject(error) {
  return Boolean(error) && (Number(error.statusCode || error.status) === 409 || error.code === 'KeyAlreadyExists' || error.statusCode === 'KeyAlreadyExists' || error.error === 'Duplicate');
}

export async function uploadFile(userId, buffer, type) {
  if (!supabase) throw new AppError(503, 'STORAGE_UNAVAILABLE', '저장소가 설정되지 않았습니다.');
  if (!Buffer.isBuffer(buffer) || !buffer.length || typeof type !== 'string' || !typePattern.test(type)) throw new AppError(400, 'INVALID_FILE', '지원하지 않는 파일 형식입니다.');
  const id = createHash('sha256').update(type).update('\0').update(buffer).digest('hex');
  return trackFileOperation(userId, 'upload', [id], async () => {
    const { error } = await repository.upload(`${userId}/${id}`, buffer, type);
    if (error && !isExistingObject(error)) throw new AppError(503, 'FILE_UPLOAD_FAILED', '파일을 업로드하지 못했습니다.');
    return { __re_media_v1: id, mime: type };
  });
}

export function validateReferences(value) {
  if (Array.isArray(value)) { value.forEach(validateReferences); return; }
  if (!value || typeof value !== 'object') return;
  if ('__re_media_v1' in value) {
    if (!idPattern.test(value.__re_media_v1) || typeof value.mime !== 'string' || !typePattern.test(value.mime) || Object.keys(value).length !== 2) throw new AppError(400, 'INVALID_FILE_REFERENCE', '파일 참조가 올바르지 않습니다.');
    return;
  }
  Object.values(value).forEach(validateReferences);
}

export async function hydrateReferences(value, ownerId, state = { bytes: 0, cache: new Map() }) {
  if (Array.isArray(value)) {
    const items = [];
    for (const item of value) items.push(await hydrateReferences(item, ownerId, state));
    return items;
  }
  if (!value || typeof value !== 'object') return value;
  if ('__re_media_v1' in value) {
    validateReferences(value);
    const key = `${value.__re_media_v1}:${value.mime}`;
    let file = state.cache.get(key);
    if (!file) {
      const { data, error } = await repository.download(`${ownerId}/${value.__re_media_v1}`);
      if (error) throw new AppError(503, 'FILE_READ_FAILED', '저장된 파일을 불러오지 못했습니다.');
      const bytes = Buffer.from(await data.arrayBuffer());
      file = { size: bytes.length, data: `data:${value.mime};base64,${bytes.toString('base64')}` };
      state.cache.set(key, file);
    }
    state.bytes += file.size;
    if (state.bytes > 100 * 1024 * 1024) throw new AppError(413, 'DRAFT_TOO_LARGE', '초안의 파일 총 크기가 100MB를 넘어요.');
    return file.data;
  }
  const result = {};
  for (const [key, item] of Object.entries(value)) result[key] = await hydrateReferences(item, ownerId, state);
  return result;
}
