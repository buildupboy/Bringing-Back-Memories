// 테이블: story_likes — 이야기 좋아요 (user_id, story_id 가 PK)
import { supabase } from '../lib/supabase.js';
import { unwrap } from '../utils/db.js';

export async function insert(userId, storyId) {
  unwrap(
    await supabase
      .from('story_likes')
      .upsert({ user_id: userId, story_id: storyId }, { onConflict: 'user_id,story_id', ignoreDuplicates: true }),
  );
}

export async function remove(userId, storyId) {
  unwrap(await supabase.from('story_likes').delete().eq('user_id', userId).eq('story_id', storyId));
}
