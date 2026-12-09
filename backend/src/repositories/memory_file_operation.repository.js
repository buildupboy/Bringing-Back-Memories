import { supabase } from '../lib/supabase.js';

export async function begin(ownerId, kind, fileIds) {
  return supabase.from('re_memory_file_operations').insert({ owner_id: ownerId, kind, file_ids: fileIds }).select('id,started_at').single();
}

export function safeFinishedAt(startedAt, now = Date.now()) {
  const started = Date.parse(startedAt);
  if (!Number.isFinite(started)) throw new Error('Missing operation start time');
  // Date.parse drops sub-millisecond precision. One millisecond keeps this
  // timestamp after the database start even when the application clock lags.
  return new Date(Math.max(now, started + 1)).toISOString();
}

export async function finish(id, status, startedAt) {
  return supabase.from('re_memory_file_operations').update({ status, finished_at: safeFinishedAt(startedAt) }).eq('id', id).eq('status', 'pending').select('id').single();
}
