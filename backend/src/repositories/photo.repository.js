import { supabase } from '../lib/supabase.js';
export function findIncludedByProject(projectId) {
  return supabase.from('photos').select('id,original_bucket,original_path,mime_type,file_size,title,description,sort_order,created_at').eq('project_id', projectId).eq('selection_status', 'included').order('sort_order', { ascending: true, nullsFirst: false }).order('created_at', { ascending: true }).limit(101);
}
export function downloadOriginal(path) { return supabase.storage.from('album-photos').download(path); }
