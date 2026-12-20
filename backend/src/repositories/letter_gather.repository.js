import { supabase } from '../lib/supabase.js';
import { AppError } from '../utils/AppError.js';

function check({ data, error }, code = 'LETTER_GATHER_DB_ERROR') {
  if (error) {
    console.error('[letter_gather.repository]', error.code, error.message);
    throw new AppError(500, code, '편지 수집 정보를 처리하지 못했어요. 잠시 후 다시 시도해 주세요.');
  }
  return data;
}

export async function revokeActive(ownerId, bookId) {
  return check(await supabase.from('re_letter_gather_invites').update({ revoked_at: new Date().toISOString() })
    .eq('owner_id', ownerId).eq('book_id', bookId).is('revoked_at', null));
}

export async function insertInvite(row) {
  return check(await supabase.from('re_letter_gather_invites').insert(row).select().single());
}

export async function findInviteByHash(tokenHash) {
  return check(await supabase.from('re_letter_gather_invites').select('*').eq('token_hash', tokenHash).maybeSingle());
}

export async function findOwnedInvite(ownerId, tokenHash) {
  return check(await supabase.from('re_letter_gather_invites').select('*').eq('owner_id', ownerId).eq('token_hash', tokenHash).maybeSingle());
}

export async function revokeInvite(id) {
  return check(await supabase.from('re_letter_gather_invites').update({ revoked_at: new Date().toISOString() }).eq('id', id));
}

export async function insertSubmission(row) {
  return check(await supabase.from('re_letter_gather_submissions').insert(row).select().single());
}

export async function countSubmissions(inviteId) {
  const { count, error } = await supabase.from('re_letter_gather_submissions').select('id', { count: 'exact', head: true }).eq('invite_id', inviteId);
  check({ data: null, error });
  return count ?? 0;
}

export async function listOwnerSubmissions(ownerId, bookId) {
  return check(await supabase.from('re_letter_gather_submissions')
    .select('id, invite_id, sender_name, title, author, letter_date, body, image_ref, content_type, created_at, re_letter_gather_invites!inner(owner_id, book_title)')
    .eq('re_letter_gather_invites.owner_id', ownerId).eq('re_letter_gather_invites.book_id', bookId).order('created_at', { ascending: false }).limit(200)) ?? [];
}

export async function deleteOwnedSubmission(ownerId, bookId, submissionId) {
  const row = check(await supabase.from('re_letter_gather_submissions')
    .select('id, invite_id, re_letter_gather_invites!inner(owner_id)').eq('id', submissionId)
    .eq('re_letter_gather_invites.owner_id', ownerId).eq('re_letter_gather_invites.book_id', bookId).maybeSingle());
  if (!row) return false;
  check(await supabase.from('re_letter_gather_submissions').delete().eq('id', row.id));
  return true;
}
