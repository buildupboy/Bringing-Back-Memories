import * as repository from '../repositories/memory_file_operation.repository.js';
import { AppError } from '../utils/AppError.js';

// Call after validateReferences. Journal references before changing Storage.
export function referenceIds(value, ids = new Set()) {
  if (Array.isArray(value)) value.forEach(item => referenceIds(item, ids));
  else if (value && typeof value === 'object') {
    if ('__re_media_v1' in value) ids.add(value.__re_media_v1);
    else Object.values(value).forEach(item => referenceIds(item, ids));
  }
  return [...ids];
}

export async function trackFileOperation(ownerId, kind, fileIds, work, journal = repository) {
  const started = await journal.begin(ownerId, kind, [...new Set(fileIds)].sort());
  if (started.error || !started.data?.id || !Number.isFinite(Date.parse(started.data?.started_at))) throw new AppError(503, 'FILE_TRACKING_UNAVAILABLE', '파일 보호 상태를 기록하지 못했습니다. 잠시 후 다시 시도해 주세요.');
  let result;
  try { result = await work(); }
  catch (error) {
    // If completion cannot be recorded, keep the pending protection indefinitely.
    await journal.finish(started.data.id, 'failed', started.data.started_at).catch(() => {});
    throw error;
  }
  const finished = await journal.finish(started.data.id, 'succeeded', started.data.started_at);
  if (finished.error || !finished.data?.id) throw new AppError(503, 'FILE_TRACKING_UNAVAILABLE', '파일 처리 상태를 확인하지 못했습니다. 다시 시도해 주세요.');
  return result;
}
