// 테이블: showcase_book_pages — 운영자 콘텐츠. 공개 페이지만 읽는다
import { supabase } from '../lib/supabase.js';
import { unwrap } from '../utils/db.js';

export async function findPublicByBook(bookId) {
  return unwrap(
    await supabase
      .from('showcase_book_pages')
      .select('id, page_label, image_path, sort_order')
      .eq('showcase_book_id', bookId)
      .eq('is_public', true)
      .order('sort_order', { ascending: true }),
  );
}
