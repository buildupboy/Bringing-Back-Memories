// 테이블: home_prompts — 운영자 콘텐츠
import { supabase } from '../lib/supabase.js';
import { unwrap } from '../utils/db.js';

const COLUMNS = 'id, product_type, chip_label, question, answer_hint, before_image_path, after_image_path, steps, display_order';

export async function findActive() {
  return unwrap(
    await supabase.from('home_prompts').select(COLUMNS).eq('is_active', true).order('display_order', { ascending: true }),
  );
}

export async function findActiveById(id) {
  return unwrap(await supabase.from('home_prompts').select(COLUMNS).eq('is_active', true).eq('id', id).maybeSingle());
}
