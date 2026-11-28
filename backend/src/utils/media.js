// 이미지·영상 경로 → 브라우저에서 열 수 있는 주소
//   '/media/...' 또는 'http...' : 그대로 (프론트 public 폴더 · 외부 주소)
//   'bucket/path'               : Supabase Storage 공개 주소
import { env } from '../config/env.js';

export function toMediaUrl(path, bucket) {
  if (!path) return null;
  if (path.startsWith('/') || path.startsWith('http')) return path;
  const full = bucket ? `${bucket}/${path}` : path;
  return `${env.supabaseUrl}/storage/v1/object/public/${full}`;
}
