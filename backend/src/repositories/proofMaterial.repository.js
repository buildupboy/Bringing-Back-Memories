// 시안 재료 (읽기 전용): 고객이 만들기 화면에서 만든 표지 · 사진
//   테이블 book_specs · photos 는 사진첩 파트 소유다. 여기서는 읽기만 한다.
//   쪽 배치(어느 쪽에 어떤 사진)는 아직 고객 기기에만 있어서, 사진 순서(sort_order)대로 한 쪽에 한 장씩 놓는다.
import { supabase } from '../lib/supabase.js';
import { unwrap } from './_supabaseErrors.js';

export async function findBookSpec(projectId) {
  if (!supabase) return null;
  return unwrap(
    await supabase
      .from('book_specs')
      .select('size, cover_type, cover_style, cover_title, cover_photo_id, page_count, cover_options')
      .eq('project_id', projectId)
      .maybeSingle(),
  );
}

// 책에 넣기로 고른 사진 (고른 게 없으면 올린 사진 전부)
export async function listBookPhotos(projectId, limit = 120) {
  if (!supabase) return [];
  const query = () =>
    supabase
      .from('photos')
      .select('id, original_bucket, original_path, title, taken_on, place, sort_order, created_at, selection_status')
      .eq('project_id', projectId)
      .order('sort_order', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: true })
      .limit(limit);
  const included = unwrap(await query().eq('selection_status', 'included'));
  if (included.length) return included;
  return unwrap(await query().neq('selection_status', 'excluded'));
}

export async function findPhotosByIds(ids) {
  if (!supabase || ids.length === 0) return [];
  return unwrap(await supabase.from('photos').select('id, original_bucket, original_path').in('id', ids));
}

// 미리보기 주소 (1시간)
export async function signedUrl(bucket, path, seconds = 3600) {
  if (!supabase || !bucket || !path) return null;
  const { data } = await supabase.storage.from(bucket).createSignedUrl(path, seconds);
  return data?.signedUrl ?? null;
}
