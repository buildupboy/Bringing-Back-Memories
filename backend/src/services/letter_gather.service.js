import { createHash, randomBytes } from 'node:crypto';
import { supabase } from '../lib/supabase.js';
import { AppError } from '../utils/AppError.js';
import * as repository from '../repositories/letter_gather.repository.js';
import { hydrateReferences, uploadFile } from './memory_file.service.js';

const INVITE_DAYS = 7;
const MAX_SUBMISSIONS = 50;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const hash = token => createHash('sha256').update(token).digest('hex');
const active = invite => invite && !invite.revoked_at && new Date(invite.expires_at) > new Date();

function requireStorage() {
  if (!supabase) throw new AppError(503, 'STORAGE_UNAVAILABLE', '편지 수집을 사용할 수 없어요. 저장소 설정을 확인해 주세요.');
}

function cleanText(value, max, label, required = false) {
  const result = String(value ?? '').trim();
  if (required && !result) throw new AppError(400, 'INVALID_INPUT', `${label}을(를) 입력해 주세요.`);
  if (result.length > max) throw new AppError(400, 'INVALID_INPUT', `${label}은(는) ${max}자 이내로 입력해 주세요.`);
  return result;
}

function cleanDate(value) {
  const date = cleanText(value, 10, '날짜');
  if (!date) return null;
  const parsed = new Date(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new AppError(400, 'INVALID_INPUT', '날짜를 확인해 주세요.');
  }
  return date;
}

export async function createInvite(ownerId, bookTitle, bookId, collectionType = 'letter') {
  requireStorage();
  if (!uuidPattern.test(String(bookId ?? ''))) throw new AppError(400, 'INVALID_INPUT', '서간집 초안 정보를 확인해 주세요.');
  if (!['letter', 'keyring'].includes(collectionType)) throw new AppError(400, 'INVALID_INPUT', '초대 형식을 확인해 주세요.');
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + INVITE_DAYS * 86400000).toISOString();
  await repository.revokeActive(ownerId, bookId);
  await repository.insertInvite({ owner_id: ownerId, book_id: bookId, token_hash: hash(token), book_title: cleanText(bookTitle, 120, '책 제목') || '우리 가족의 편지들', collection_type: collectionType, expires_at: expiresAt });
  return { token, path: `/letter-invite/${token}`, expiresAt, maxSubmissions: MAX_SUBMISSIONS };
}

export async function getInvite(token) {
  requireStorage();
  const invite = await repository.findInviteByHash(hash(token));
  if (!active(invite)) throw new AppError(404, 'LETTER_INVITE_UNAVAILABLE', '편지를 받을 수 없는 링크예요. 링크를 보낸 가족에게 새 링크를 요청해 주세요.');
  return { bookTitle: invite.book_title, collectionType: invite.collection_type || 'letter', expiresAt: invite.expires_at };
}

async function acceptedInvite(token) {
  const invite = await repository.findInviteByHash(hash(token));
  if (!active(invite)) throw new AppError(404, 'LETTER_INVITE_UNAVAILABLE', '편지를 받을 수 없는 링크예요. 링크를 보낸 가족에게 새 링크를 요청해 주세요.');
  if (await repository.countSubmissions(invite.id) >= MAX_SUBMISSIONS) throw new AppError(429, 'LETTER_SUBMISSION_LIMIT', '이 링크로 받을 수 있는 편지 수가 가득 찼어요. 링크를 보낸 가족에게 알려 주세요.');
  return invite;
}

export async function submitText(token, input) {
  requireStorage();
  const invite = await acceptedInvite(token);
  if (invite.collection_type === 'keyring' && input.contentType && input.contentType !== 'letter') throw new AppError(400, 'INVALID_INPUT', '보낼 기록 형식을 확인해 주세요.');
  return repository.insertSubmission({
    invite_id: invite.id,
    content_type: 'letter',
    sender_name: cleanText(input.senderName, 60, '보내는 사람', true),
    title: cleanText(input.title, 120, '편지 제목', true),
    author: cleanText(input.author, 60, '작성자'),
    letter_date: cleanDate(input.date),
    body: cleanText(input.body, 12000, '편지 내용', true),
  });
}

export async function submitImage(token, input, buffer, mimeType) {
  requireStorage();
  const invite = await acceptedInvite(token);
  const senderName = cleanText(input.senderName, 60, '보내는 사람', true);
  const title = cleanText(input.title, 120, '편지 제목', true);
  const contentType = input.contentType || 'letter';
  const mime = String(mimeType || '').toLowerCase();
  const validMime = contentType === 'photo' ? /^image\/(jpeg|png|webp|heic|heif)$/i.test(mime)
    : contentType === 'video' ? /^video\/(mp4|webm|quicktime)$/i.test(mime)
      : contentType === 'audio' ? /^audio\/(mpeg|mp4|wav|webm|ogg|aac|x-m4a)$/i.test(mime)
        : contentType === 'letter' && /^image\/(jpeg|png|webp|heic|heif)$/i.test(mime);
  if (!Buffer.isBuffer(buffer) || !buffer.length || !validMime) {
    throw new AppError(400, 'INVALID_FILE', '초대 형식에 사용할 수 있는 파일을 선택해 주세요.');
  }
  if (invite.collection_type !== 'keyring' && contentType !== 'letter') throw new AppError(400, 'INVALID_INPUT', '보낼 기록 형식을 확인해 주세요.');
  if (invite.collection_type === 'keyring' && !['photo', 'video', 'audio', 'letter'].includes(contentType)) throw new AppError(400, 'INVALID_INPUT', '보낼 기록 형식을 확인해 주세요.');
  const maxBytes = contentType === 'video' ? 50 : 20;
  if (buffer.length > maxBytes * 1024 * 1024) throw new AppError(413, 'FILE_TOO_LARGE', `파일은 ${maxBytes}MB 이하로 올려 주세요.`);
  const imageRef = await uploadFile(invite.owner_id, buffer, mime);
  return repository.insertSubmission({
    invite_id: invite.id,
    content_type: contentType,
    sender_name: senderName,
    title,
    author: cleanText(input.author, 60, '작성자'),
    letter_date: cleanDate(input.date),
    body: cleanText(input.body, 12000, '편지 내용'),
    image_ref: imageRef,
  });
}

export async function listInbox(ownerId, bookId) {
  requireStorage();
  if (!uuidPattern.test(String(bookId ?? ''))) throw new AppError(400, 'INVALID_INPUT', '서간집 초안 정보를 확인해 주세요.');
  const rows = await repository.listOwnerSubmissions(ownerId, bookId);
  return hydrateReferences(rows.map(({ re_letter_gather_invites, ...row }) => ({ ...row, bookTitle: re_letter_gather_invites?.book_title })), ownerId);
}

export async function removeSubmission(ownerId, bookId, id) {
  requireStorage();
  if (!uuidPattern.test(String(bookId ?? '')) || !await repository.deleteOwnedSubmission(ownerId, bookId, id)) throw new AppError(404, 'LETTER_SUBMISSION_NOT_FOUND', '받은 편지를 찾지 못했어요.');
  return { deleted: true };
}

export async function revokeInvite(ownerId, token) {
  requireStorage();
  const invite = await repository.findOwnedInvite(ownerId, hash(token));
  if (!invite) throw new AppError(404, 'LETTER_INVITE_NOT_FOUND', '편지 초대 링크를 찾지 못했어요.');
  await repository.revokeInvite(invite.id);
  return { revoked: true };
}
