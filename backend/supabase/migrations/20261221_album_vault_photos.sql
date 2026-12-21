-- 공동 보관함에 남겨 둔 사진첩 사진: 사진첩을 지울 때 「보관함 사진은 남기기」를 고르면
--   사진첩 사진(내가 올린 사진 + 초대 링크로 가족이 올린 사진)을 여기로 옮겨 둔다.
--   photos 행은 사진첩과 함께 지워지지만, Storage(album-photos) 파일은 지우지 않고 이 표가 가리킨다.
-- Supabase SQL 편집기나 apply_migration 으로 적용한다. (서버는 service_role 키로만 접근한다: RLS 는 켜 두고 정책은 두지 않는다)

create table if not exists public.album_vault_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  bucket text not null,
  path text not null,
  contributor_name text,                           -- 올린 가족 이름. 비어 있으면 내가 올린 사진
  album_title text,                                -- 지운 사진첩 이름 (보관함에 함께 보여 준다)
  uploaded_at timestamptz not null,                -- 가족이 처음 사진을 올린 시각
  created_at timestamptz not null default now()
);
create index if not exists album_vault_photos_user_idx on public.album_vault_photos(user_id, uploaded_at desc);
alter table public.album_vault_photos enable row level security;

-- 남겨 둔 사진에 붙어 있던 녹음 · 영상 (photo_media 와 같은 모양). 파일은 album-media 등 원래 버킷에 그대로 둔다.
create table if not exists public.album_vault_media (
  id uuid primary key default gen_random_uuid(),
  vault_photo_id uuid not null references public.album_vault_photos(id) on delete cascade,
  kind text not null check (kind in ('voice', 'video')),
  bucket text not null,
  path text not null,
  file_name text,
  mime_type text,
  file_size bigint check (file_size is null or file_size > 0),
  duration_seconds numeric check (duration_seconds is null or duration_seconds >= 0),
  transcript_text text,
  created_at timestamptz not null default now()
);
create index if not exists album_vault_media_photo_idx on public.album_vault_media(vault_photo_id);
alter table public.album_vault_media enable row level security;
