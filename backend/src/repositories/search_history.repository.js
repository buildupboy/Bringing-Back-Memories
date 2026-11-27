// 테이블: search_histories — 최근 검색어
import { supabase } from '../lib/supabase.js';
import { unwrap } from '../utils/db.js';

export async function insert(userId, query) {
  unwrap(await supabase.from('search_histories').insert({ user_id: userId, query }));
}

export async function findRecentByUser(userId, limit = 30) {
  return unwrap(
    await supabase
      .from('search_histories')
      .select('query, searched_at')
      .eq('user_id', userId)
      .order('searched_at', { ascending: false })
      .limit(limit),
  );
}
