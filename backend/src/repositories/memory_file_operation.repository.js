import { supabase } from '../lib/supabase.js';

export async function begin(ownerId, kind, fileIds) {
  return supabase.from('re_memory_file_operations').insert({ owner_id: ownerId, kind, file_ids: fileIds }).select('id').single();
}

export async function finish(id, status) {
  return supabase.from('re_memory_file_operations').update({ status, finished_at: new Date().toISOString() }).eq('id', id).eq('status', 'pending').select('id').single();
}
