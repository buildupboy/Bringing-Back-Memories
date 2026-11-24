-- 사진첩 전용: 사진에 연결하는 목소리/동영상 미디어 + 저장 버킷
-- (RE Supabase 프로젝트에 apply_migration 으로 이미 적용된 내용의 기록본)
create table if not exists public.photo_media (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid not null references public.photos(id) on delete cascade,
  kind text not null check (kind in ('voice', 'video')),
  bucket text not null,
  path text not null,
  file_name text,
  mime_type text,
  file_size bigint check (file_size is null or file_size > 0),
  duration_seconds numeric check (duration_seconds is null or duration_seconds >= 0),
  question_key text,
  transcript_text text,
  transcript_source text check (transcript_source in ('manual', 'stt')),
  use_as_caption boolean not null default false,
  qr_code_id uuid references public.qr_codes(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists photo_media_photo_id_idx on public.photo_media(photo_id);
create unique index if not exists photo_media_one_video_per_photo on public.photo_media(photo_id) where kind = 'video';

alter table public.photo_media enable row level security;

create policy photo_media_owner_all on public.photo_media
  for all to authenticated
  using (exists (
    select 1 from public.photos p join public.projects pr on pr.id = p.project_id
    where p.id = photo_media.photo_id and pr.user_id = auth.uid()))
  with check (exists (
    select 1 from public.photos p join public.projects pr on pr.id = p.project_id
    where p.id = photo_media.photo_id and pr.user_id = auth.uid()));

-- 비공개 버킷. 경로 규칙: {user_id}/{project_id}/{파일명}
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('album-photos', 'album-photos', false, 20971520, array['image/jpeg','image/png','image/webp','image/gif','image/avif']),
  ('album-audio',  'album-audio',  false, 10485760, array['audio/webm','audio/mp4','audio/ogg','audio/mpeg','audio/wav','video/webm']),
  ('album-video',  'album-video',  false, 104857600, array['video/mp4','video/webm','video/ogg'])
on conflict (id) do nothing;

create policy album_media_owner_rw on storage.objects
  for all to authenticated
  using (bucket_id in ('album-photos','album-audio','album-video') and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id in ('album-photos','album-audio','album-video') and (storage.foldername(name))[1] = auth.uid()::text);
