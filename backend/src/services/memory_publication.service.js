import { randomBytes } from 'node:crypto';
import { supabase } from '../lib/supabase.js';
import { AppError } from '../utils/AppError.js';
import * as repository from '../repositories/memory_publication.repository.js';
import { hydrateReferences, validateReferences } from './memory_file.service.js';
import { prepareAlbum } from './memory_album.service.js';
import { referenceIds, trackFileOperation } from './memory_file_operation.service.js';

const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
const newToken = () => randomBytes(32).toString('base64url');
const pathFor = (kind, token) => `publications/${kind}/${token}.json`;

export async function listBooks(ownerId) {
  if (!supabase) throw new AppError(503, 'STORAGE_UNAVAILABLE', '저장소가 설정되지 않았습니다.');
  const { data, error } = await repository.listBooks(ownerId);
  if (error) throw new AppError(503, 'PUBLICATION_ERROR', '발행 목록을 불러오지 못했습니다.');
  return data;
}

export async function disableMemory(ownerId) {
  if (!supabase) throw new AppError(503, 'STORAGE_UNAVAILABLE', '저장소가 설정되지 않았습니다.');
  const { data, error } = await repository.setMemoryActive(ownerId, false);
  if (error) throw new AppError(503, 'PUBLICATION_ERROR', '공유를 중지하지 못했습니다.');
  if (!data) throw new AppError(404, 'PUBLICATION_NOT_FOUND', '공유 페이지가 없습니다.');
  return { disabled: true };
}

export async function deleteMemory(ownerId) {
  if (!supabase) throw new AppError(503, 'STORAGE_UNAVAILABLE', '저장소가 설정되지 않았습니다.');
  const current = await repository.findMemoryByOwner(ownerId);
  if (current.error) throw new AppError(503, 'PUBLICATION_ERROR', '공유 페이지를 확인하지 못했습니다.');
  if (!current.data) throw new AppError(404, 'PUBLICATION_NOT_FOUND', '공유 페이지가 없습니다.');
  const disabled = await repository.setMemoryActive(ownerId, false);
  if (disabled.error) throw new AppError(503, 'PUBLICATION_ERROR', '공유를 중지하지 못했습니다.');
  const removed = await repository.removePublication(pathFor('memory', current.data.token));
  if (removed.error) throw new AppError(503, 'PUBLICATION_ERROR', '공유 페이지를 삭제하지 못했습니다. 다시 시도해 주세요.');
  const deleted = await repository.deleteMemory(ownerId, current.data.token);
  if (deleted.error) throw new AppError(503, 'PUBLICATION_ERROR', '공유 정보를 삭제하지 못했습니다. 다시 시도해 주세요.');
  return { deleted: true };
}

function parse(kind, buffer) {
  let snapshot;
  try { snapshot = JSON.parse(buffer.toString('utf8')); }
  catch { throw new AppError(400, 'INVALID_PUBLICATION', '발행할 내용을 읽을 수 없습니다.'); }
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) throw new AppError(400, 'INVALID_PUBLICATION', '발행할 내용이 올바르지 않습니다.');
  if (kind === 'book' && (!Array.isArray(snapshot.letters) || snapshot.letters.length === 0)) throw new AppError(400, 'INVALID_PUBLICATION', '서간집에 편지를 추가해 주세요.');
  validateReferences(snapshot);
  const media = snapshot.file?.data;
  const expected = snapshot.type === '음성' ? 'audio/' : 'video/';
  const validMedia = typeof media === 'string' ? media.startsWith(`data:${expected}`) : Boolean(media?.__re_media_v1 && media.mime?.startsWith(expected));
  if (kind === 'qr') {
    const qrExpected = snapshot.type === '사진' ? 'image/' : snapshot.type === '동영상' ? 'video/' : null;
    const validQrMedia = qrExpected && (typeof media === 'string' ? media.startsWith(`data:${qrExpected}`) : Boolean(media?.__re_media_v1 && media.mime?.startsWith(qrExpected)));
    if (!validQrMedia) throw new AppError(400, 'INVALID_PUBLICATION', 'QR로 연결할 사진 또는 동영상 파일을 선택해 주세요.');
  }
  if (kind === 'memory' && snapshot.type !== '보관함 앨범' && (!['음성', '동영상'].includes(snapshot.type) || !validMedia)) {
    const validPhoto = snapshot.type === '사진' && (typeof media === 'string'
      ? media.startsWith('data:image/')
      : Boolean(media?.__re_media_v1 && media.mime?.startsWith('image/')));
    const letter = snapshot.receivedItem;
    const validLetter = snapshot.type === '손편지' && letter?.content_type === 'letter'
      && (String(letter.body ?? '').trim().length > 0 || Boolean(letter.image_ref));
    if (!validPhoto && !validLetter) {
      throw new AppError(400, 'INVALID_PUBLICATION', '공유할 사진, 음성, 동영상 또는 편지 기록을 선택해 주세요.');
    }
  }
  return snapshot;
}

export async function publish(ownerId, kind, buffer) {
  if (!supabase) throw new AppError(503, 'STORAGE_UNAVAILABLE', '저장소가 설정되지 않았습니다.');
  if (!['book', 'memory', 'qr'].includes(kind)) throw new AppError(400, 'INVALID_PRODUCT', '지원하지 않는 발행 유형입니다.');
  const snapshot = parse(kind, buffer);
  if (kind === 'memory' && snapshot.type === '보관함 앨범') buffer = Buffer.from(JSON.stringify(await prepareAlbum(ownerId, snapshot)));
  return trackFileOperation(ownerId, 'publication', referenceIds(JSON.parse(buffer.toString('utf8'))), async () => {
    let token;
    if (kind === 'memory') {
      const existing = await repository.findMemoryByOwner(ownerId);
      if (existing.error) throw new AppError(503, 'PUBLICATION_ERROR', '공유 주소를 확인하지 못했습니다.');
      token = existing.data?.token;
    }
    if (!token) {
      token = newToken();
      const created = await repository.insert({ owner_id: ownerId, kind, token });
      if (created.error) {
        if (kind !== 'memory' || created.error.code !== '23505') throw new AppError(503, 'PUBLICATION_ERROR', '발행 정보를 저장하지 못했습니다.');
        const existing = await repository.findMemoryByOwner(ownerId);
        if (existing.error || !existing.data) throw new AppError(503, 'PUBLICATION_ERROR', '공유 주소를 확인하지 못했습니다.');
        token = existing.data.token;
      }
    }
    const { error } = await repository.upload(pathFor(kind, token), buffer, kind === 'memory');
    if (error) {
      if (kind === 'book') await repository.deleteBook(ownerId, token);
      if (kind === 'qr') await repository.deleteQr(ownerId, token);
      throw new AppError(503, 'PUBLICATION_ERROR', '발행 내용을 저장하지 못했습니다.');
    }
    if (kind === 'memory') {
      const activated = await repository.setMemoryActive(ownerId, true);
      if (activated.error || !activated.data) throw new AppError(503, 'PUBLICATION_ERROR', '공유 페이지를 활성화하지 못했습니다.');
    }
    return { token };
  });
}

export async function read(kind, token, ownerId) {
  if (!supabase) throw new AppError(503, 'STORAGE_UNAVAILABLE', '저장소가 설정되지 않았습니다.');
  if (!['book', 'memory', 'qr'].includes(kind) || !tokenPattern.test(token)) throw new AppError(404, 'PUBLICATION_NOT_FOUND', '발행된 내용을 찾을 수 없습니다.');
  const result = await repository.findByToken(token, kind);
  if (result.error) throw new AppError(503, 'PUBLICATION_ERROR', '발행 내용을 불러오지 못했습니다.');
  if (!result.data?.active || (kind === 'book' && result.data.owner_id !== ownerId)) throw new AppError(404, 'PUBLICATION_NOT_FOUND', '발행된 내용을 찾을 수 없습니다.');
  const { data, error } = await repository.download(pathFor(kind, token));
  if (error) throw new AppError(404, 'PUBLICATION_NOT_FOUND', '발행된 내용을 찾을 수 없습니다.');
  let snapshot;
  try { snapshot = JSON.parse(await data.text()); }
  catch { throw new AppError(500, 'INVALID_PUBLICATION', '발행된 내용을 읽을 수 없습니다.'); }
  return hydrateReferences(snapshot, result.data.owner_id);
}
