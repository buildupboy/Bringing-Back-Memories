// 테이블: recommendation_items — 추천에 묶인 자료
import { supabase } from '../lib/supabase.js';
import { unwrap } from '../utils/db.js';

// 추천마다 대표 사진 1장을 고르기 위해 사진 항목만 순서대로 가져온다
export async function findPhotosByRecommendations(recommendationIds) {
  if (!recommendationIds.length) return [];
  return unwrap(
    await supabase
      .from('recommendation_items')
      .select('recommendation_id, item_id, sort_order')
      .in('recommendation_id', recommendationIds)
      .eq('item_table', 'photos')
      .eq('is_excluded', false)
      .order('sort_order', { ascending: true }),
  );
}
