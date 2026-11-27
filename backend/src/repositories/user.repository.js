// 테이블: users
import { supabase } from '../lib/supabase.js';
import { unwrap } from '../utils/db.js';

export async function findById(id) {
  return unwrap(await supabase.from('users').select('id, name, email').eq('id', id).maybeSingle());
}
