import { supabase } from '../lib/supabase.js';
export function listCompletedAlbums(ownerId) {
  return supabase.from('projects').select('id,title,photo_albums!inner(project_id)').eq('user_id', ownerId).eq('product_type', 'photobook').eq('status', 'completed').order('updated_at', { ascending: false });
}
export function findCompletedAlbum(ownerId, id) {
  return supabase.from('projects').select('id,title,photo_albums!inner(project_id)').eq('user_id', ownerId).eq('id', id).eq('product_type', 'photobook').eq('status', 'completed').maybeSingle();
}
