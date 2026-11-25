import { supabase } from '../lib/supabase.js';

const bucket = 're-memory-files';
export function upload(path, data, contentType) {
  return supabase.storage.from(bucket).upload(path, data, { contentType, upsert: false });
}
export function download(path) { return supabase.storage.from(bucket).download(path); }
