// 테이블: story_views — 이야기 시청 기록
import { supabase } from '../lib/supabase.js';
import { unwrap } from '../utils/db.js';

export async function insert({ userId, storyId, watchedSec, isCompleted }) {
  return unwrap(
    await supabase
      .from('story_views')
      .insert({ user_id: userId, story_id: storyId, watched_sec: watchedSec, is_completed: isCompleted })
      .select('id')
      .single(),
  );
}
