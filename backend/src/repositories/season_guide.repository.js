// 테이블: season_guides — 운영자 콘텐츠
import { supabase } from '../lib/supabase.js';
import { unwrap } from '../utils/db.js';

const COLUMNS = 'id, season_label, title, target_date, starts_on, ends_on, product_type, checklist, questions';

// 오늘(ymd)이 노출 기간 안에 있는 것 중 목표일이 가장 가까운 것
export async function findCurrent(ymd) {
  return unwrap(
    await supabase
      .from('season_guides')
      .select(COLUMNS)
      .eq('is_active', true)
      .lte('starts_on', ymd)
      .gte('ends_on', ymd)
      .order('target_date', { ascending: true })
      .limit(1)
      .maybeSingle(),
  );
}

export async function findActiveById(id) {
  return unwrap(await supabase.from('season_guides').select(COLUMNS).eq('is_active', true).eq('id', id).maybeSingle());
}
