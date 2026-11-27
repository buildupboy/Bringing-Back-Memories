// 테이블: showcase_stories — 운영자 콘텐츠. 공개(published)된 것만 읽는다
import { supabase } from '../lib/supabase.js';
import { unwrap } from '../utils/db.js';

const COLUMNS =
  'id, slug, product_type, title, family_label, summary, interview_quote, interview_by, video_path, subtitle_path, thumbnail_path, duration_sec, display_order, created_at';

export async function findPublished(productType) {
  let query = supabase.from('showcase_stories').select(COLUMNS).eq('status', 'published');
  if (productType) query = query.eq('product_type', productType);
  return unwrap(await query.order('display_order', { ascending: true }));
}

export async function findPublishedBySlug(slug) {
  return unwrap(
    await supabase.from('showcase_stories').select(COLUMNS).eq('status', 'published').eq('slug', slug).maybeSingle(),
  );
}

export async function findPublishedById(id) {
  return unwrap(
    await supabase.from('showcase_stories').select(COLUMNS).eq('status', 'published').eq('id', id).maybeSingle(),
  );
}

export async function searchPublished(term, limit = 10) {
  return unwrap(
    await supabase
      .from('showcase_stories')
      .select(COLUMNS)
      .eq('status', 'published')
      .or(`title.ilike.%${term}%,summary.ilike.%${term}%`)
      .order('display_order', { ascending: true })
      .limit(limit),
  );
}
