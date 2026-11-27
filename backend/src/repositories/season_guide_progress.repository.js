// 테이블: season_guide_progress — 체크리스트 진행 (user_id, season_guide_id 가 PK)
import { supabase } from '../lib/supabase.js';
import { unwrap } from '../utils/db.js';

export async function find(userId, guideId) {
  return unwrap(
    await supabase
      .from('season_guide_progress')
      .select('checked_items')
      .eq('user_id', userId)
      .eq('season_guide_id', guideId)
      .maybeSingle(),
  );
}

export async function upsert(userId, guideId, checkedItems) {
  unwrap(
    await supabase
      .from('season_guide_progress')
      .upsert(
        { user_id: userId, season_guide_id: guideId, checked_items: checkedItems, updated_at: new Date().toISOString() },
        { onConflict: 'user_id,season_guide_id' },
      ),
  );
}
