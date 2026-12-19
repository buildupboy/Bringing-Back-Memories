-- 레시피 함께 모으기: 링크를 받은 가족이 로그인 없이 영상 · 녹음 · 손글씨 메모 사진을 올린다.
-- 사진첩(projects / invite_links)과 따로 두는 이유: 레시피 작성 내용은 아직 브라우저에만 있어서 서버 프로젝트가 없다.
--   소유자 한 명이 「함께 모으기 보관함」 하나를 갖고, 가족이 올린 파일은 소유자가 레시피로 가져간다.
-- Supabase SQL 편집기나 apply_migration 으로 적용한다. (서버는 service_role 키로만 접근하므로 RLS 정책은 두지 않는다)

create table if not exists public.recipe_collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  title text not null,                             -- 레시피 이름. 레시피마다 보관함 · 초대 주소가 따로 있다
  created_at timestamptz not null default now()
);
drop index if exists public.recipe_collections_user_uidx; -- 예전에는 사용자당 보관함 1개였다
create unique index if not exists recipe_collections_user_title_uidx on public.recipe_collections(user_id, title);

create table if not exists public.recipe_collect_invites (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.recipe_collections(id) on delete cascade,
  token_hash text not null unique,                 -- 토큰 원문은 저장하지 않는다
  expires_at timestamptz not null,
  max_per_person int not null default 50,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists recipe_collect_invites_collection_idx on public.recipe_collect_invites(collection_id);

create table if not exists public.recipe_contributions (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.recipe_collections(id) on delete cascade,
  invite_id uuid references public.recipe_collect_invites(id) on delete set null,
  guest_id uuid not null,                          -- 올린 사람 한 명을 구분하는 값 (기기에 저장)
  contributor_name text not null,
  kind text not null check (kind in ('video', 'voice', 'memo', 'photo')), -- photo: 책에 넣을 사진
  bucket text not null,
  path text not null,
  file_name text,
  mime_type text,
  file_size bigint check (file_size is null or file_size > 0),
  duration_seconds numeric check (duration_seconds is null or duration_seconds >= 0),
  imported_at timestamptz,                         -- 소유자가 레시피로 가져간 시각
  created_at timestamptz not null default now()
);
-- 예전에 (video, voice, memo)만 허용하던 표에도 photo 를 허용한다. 이미 만든 표라면 이 줄이 제약을 바꿔 준다.
alter table public.recipe_contributions drop constraint if exists recipe_contributions_kind_check;
alter table public.recipe_contributions add constraint recipe_contributions_kind_check check (kind in ('video', 'voice', 'memo', 'photo'));
create index if not exists recipe_contributions_collection_idx on public.recipe_contributions(collection_id, created_at);
create index if not exists recipe_contributions_guest_idx on public.recipe_contributions(guest_id);

alter table public.recipe_collections enable row level security;
alter table public.recipe_collect_invites enable row level security;
alter table public.recipe_contributions enable row level security;

-- 비공개 버킷. 경로 규칙: {user_id}/{collection_id}/{파일명}
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('recipe-collect', 'recipe-collect', false, 104857600,
   array['image/jpeg','image/png','image/webp','image/gif','image/avif',
         'audio/webm','audio/mp4','audio/x-m4a','audio/aac','audio/ogg','audio/mpeg','audio/wav','video/webm',
         'video/mp4','video/ogg','video/quicktime'])
on conflict (id) do nothing;
