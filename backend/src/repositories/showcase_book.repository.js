// 테이블: showcase_books — 운영자 콘텐츠
import { supabase } from '../lib/supabase.js';
import { unwrap } from '../utils/db.js';

const COLUMNS = 'id, story_id, product_type, title, spec_chips, page_count, item_count, material_counts';

export async function findById(id) {
  return unwrap(await supabase.from('showcase_books').select(COLUMNS).eq('id', id).maybeSingle());
}

export async function findByStory(storyId) {
  return unwrap(await supabase.from('showcase_books').select(COLUMNS).eq('story_id', storyId).limit(1).maybeSingle());
}
