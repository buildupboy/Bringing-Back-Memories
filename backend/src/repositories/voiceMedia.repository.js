// 목소리 모음(N-06)용 읽기 전용 조회 — 모든 책 · 사진에 담긴 목소리
//   - 사진첩(DB): photo_media(kind = voice) → photos → projects (사진첩 파트 소유, 여기서는 읽기만)
//   - 시연 데이터: project_media(kind = voice)
import { supabase } from '../lib/supabase.js';
import { unwrap } from './_supabaseErrors.js';

// 내 프로젝트의 사진에 붙은 목소리 (DB). 사진 · 프로젝트를 같이 가져온다.
export async function findAlbumVoicesByUser(userId) {
  if (!supabase) return [];
  return unwrap(
    await supabase
      .from('photo_media')
      .select(
        'id, kind, bucket, path, duration_seconds, transcript_text, created_at, photo:photos!photo_media_photo_id_fkey!inner(id, title, people_text, sort_order, project:projects!photos_project_id_fkey!inner(id, title, user_id, product_type, status))',
      )
      .eq('kind', 'voice')
      .eq('photo.project.user_id', userId)
      .order('created_at', { ascending: false }),
  );
}

export async function signedUrl(bucket, path, seconds = 3600) {
  if (!supabase || !bucket || !path) return null;
  const { data } = await supabase.storage.from(bucket).createSignedUrl(path, seconds);
  return data?.signedUrl ?? null;
}
