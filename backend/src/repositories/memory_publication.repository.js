import { supabase } from '../lib/supabase.js';

const table = 're_memory_publications';
const bucket = 're-memory-backups';

export async function findByToken(token, kind) {
  return supabase.from(table).select('owner_id,kind,token,active').eq('token', token).eq('kind', kind).maybeSingle();
}
export async function findMemoryByOwner(ownerId) {
  return supabase.from(table).select('token,active').eq('owner_id', ownerId).eq('kind', 'memory').maybeSingle();
}
export async function insert(record) { return supabase.from(table).insert(record).select('token').single(); }
export async function deleteBook(ownerId, token) {
  return supabase.from(table).delete().eq('owner_id', ownerId).eq('kind', 'book').eq('token', token);
}
export async function deleteQr(ownerId, token) {
  return supabase.from(table).delete().eq('owner_id', ownerId).eq('kind', 'qr').eq('token', token);
}
export async function deleteMemory(ownerId, token) {
  return supabase.from(table).delete().eq('owner_id', ownerId).eq('kind', 'memory').eq('token', token);
}
export async function removePublication(path) { return supabase.storage.from(bucket).remove([path]); }
export async function listBooks(ownerId) {
  return supabase.from(table).select('token,created_at').eq('owner_id', ownerId).eq('kind', 'book').eq('active', true).order('created_at', { ascending: false });
}
export async function setMemoryActive(ownerId, active) {
  return supabase.from(table).update({ active }).eq('owner_id', ownerId).eq('kind', 'memory').select('token').maybeSingle();
}
export async function upload(path, data, upsert) {
  return supabase.storage.from(bucket).upload(path, data, { contentType: 'application/json', upsert });
}
export async function download(path) { return supabase.storage.from(bucket).download(path); }
