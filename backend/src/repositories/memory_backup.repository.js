import { supabase } from '../lib/supabase.js';

const bucket = 're-memory-backups';

export async function download(path) {
  return supabase.storage.from(bucket).download(path);
}

export async function upload(path, data) {
  return supabase.storage.from(bucket).upload(path, data, { contentType: 'application/json', upsert: true });
}
