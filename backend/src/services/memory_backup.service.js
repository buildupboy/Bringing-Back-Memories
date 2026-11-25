import { supabase } from '../lib/supabase.js';
import { AppError } from '../utils/AppError.js';
import * as repository from '../repositories/memory_backup.repository.js';
import { hydrateReferences, validateReferences } from './memory_file.service.js';
import { referenceIds, trackFileOperation } from './memory_file_operation.service.js';

const allowed = new Set(['letter-book', 'nfc-keyring', 'handwriting-samples']);
function pathFor(userId, type) {
  if (!allowed.has(type)) throw new AppError(400, 'INVALID_PRODUCT', '지원하지 않는 제작물입니다.');
  if (!supabase) throw new AppError(503, 'STORAGE_UNAVAILABLE', '저장소가 설정되지 않았습니다.');
  return `${userId}/${type}.json`;
}

export async function readBackup(userId, type) {
  const { data, error } = await repository.download(pathFor(userId, type));
  if (error) {
    if (Number(error.statusCode || error.status) === 404) throw new AppError(404, 'BACKUP_NOT_FOUND', '저장된 초안이 없습니다.');
    throw new AppError(503, 'STORAGE_ERROR', '서버 초안을 불러오지 못했습니다.');
  }
  let result;
  try { result = JSON.parse(await data.text()); }
  catch { throw new AppError(500, 'INVALID_BACKUP', '저장된 초안을 읽을 수 없습니다.'); }
  return hydrateReferences(result, userId);
}

export async function saveBackup(userId, type, buffer) {
  const path = pathFor(userId, type);
  let value;
  try { value = JSON.parse(buffer.toString('utf8')); }
  catch { throw new AppError(400, 'INVALID_BACKUP', '초안 형식이 올바르지 않습니다.'); }
  if (!value || value.version !== 1 || value.type !== type || !value.draft || typeof value.draft !== 'object' || Array.isArray(value.draft)) {
    throw new AppError(400, 'INVALID_BACKUP', '초안 형식이 올바르지 않습니다.');
  }
  validateReferences(value);
  return trackFileOperation(userId, 'backup', referenceIds(value), async () => {
    const { error } = await repository.upload(path, buffer);
    if (error) throw new AppError(503, 'STORAGE_ERROR', '서버에 초안을 저장하지 못했습니다.');
    return { saved: true };
  });
}
