-- ⚠ 참고용 초안 — 실행하지 마세요.
--   예전 schema.sql 에 적어 둔 내 기록 · MY 파트 설계안이다. schema.sql 이 팀에서 지워져(→ migrations/) 여기로 옮겼다.
--   지금 백엔드의 내 기록 · MY 는 repositories/_mock/db.js(인메모리)로 돌아간다.
--   실제 DB 로 옮길 때 DB 통합본과 맞춰 migrations/ 에 새 파일로 만든다.

-- =====================================================================
-- [초안] 내 기록 · MY 파트 (노션 「기능 정리 › 4. 내 기록, My › 7. 소유 테이블」)
--   지금 백엔드는 repositories/_mock/db.js(인메모리)로 돌아간다. 아래는 Supabase 로 옮길 때의 설계안.
--   ⚠ projects.status 값이 노션 상태값으로 바뀐다 — 제작 파트와 맞춘 뒤 실행할 것.
-- =====================================================================

-- projects: 노션 상태값 + 주문 추적 · 책장에 필요한 컬럼
alter table public.projects drop constraint if exists projects_status_check;
alter table public.projects add constraint projects_status_check check (status in (
  'draft', 'collecting', 'producing', 'awaiting_approval', 'revising',
  'confirmed', 'printing', 'shipping', 'completed', 'cancelled'));
alter table public.projects
  add column if not exists intake_method        text check (intake_method in ('mobile', 'pickup')),
  add column if not exists order_no             text,
  add column if not exists expected_arrival_at  timestamptz,
  add column if not exists page_count           integer,
  add column if not exists has_physical         boolean not null default true,
  add column if not exists digital_price_paid   integer check (digital_price_paid >= 0),
  add column if not exists completed_at         timestamptz,
  add column if not exists reorder_of           uuid references public.projects (id) on delete set null,
  add column if not exists reorder_type         text check (reorder_type in ('extra_copy', 'to_physical', 'revision')),
  add column if not exists shipping             jsonb;   -- 받는 분 { name, phone, address }

-- project_status_histories: 단계 목록 + 단계별 상태. 화면은 이 행을 그대로 그린다 (단계 하드코딩 금지)
create table if not exists public.project_status_histories (
  id              uuid primary key default gen_random_uuid(),
  project_id      uuid not null references public.projects (id) on delete cascade,
  seq             integer not null,
  key             text not null,                 -- received, original_arrived, scan, ai_restore, expert_review, proof, ...
  label           text not null,
  state           text not null default 'pending' check (state in ('done', 'current', 'pending')),
  needs_customer  boolean not null default false, -- 고객 응답이 있어야 넘어가는 단계 → 「지금 해야 할 일」
  action          text,                           -- proof | recipe_measure
  detail          text,
  progress_text   text,                           -- 예) 5장 중 2장 완료
  occurred_at     timestamptz,
  expected_at     timestamptz,
  due_at          timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (project_id, seq)
);

-- project_members: 비회원 가족(링크로 들어온 사람)도 담는다
alter table public.project_members alter column user_id drop not null;
alter table public.project_members drop constraint if exists project_members_role_check;
alter table public.project_members add constraint project_members_role_check
  check (role in ('owner', 'editor', 'contributor', 'viewer_uploader'));
alter table public.project_members
  add column if not exists display_name text,
  add column if not exists guest_key    text;     -- 기기별 키 (회원가입 없이 '내가 올린 사진' 구분)

-- invite_links: 회수
alter table public.invite_links add column if not exists revoked_at timestamptz;

-- photos: 가족 업로드 · 중복 판정 · 같은 날 묶음 · 앨범 선택
alter table public.photos alter column original_path drop not null;
alter table public.photos
  add column if not exists member_id           uuid references public.project_members (id) on delete set null,
  add column if not exists uploader_name       text,
  add column if not exists client_id           text,          -- 이어 올리기 (같은 파일 재전송 방지)
  add column if not exists width               integer,
  add column if not exists height              integer,
  add column if not exists hash                text,          -- 8×8 평균 해시 (16진수 16자리)
  add column if not exists group_key           text,
  add column if not exists group_label         text,
  add column if not exists year_label          text,
  add column if not exists hidden_as_duplicate boolean not null default false,
  add column if not exists selected            boolean not null default false;
create unique index if not exists photos_project_client_idx on public.photos (project_id, client_id);

-- photo_duplicates: 「같은 사진」 묶음. 합친 사진은 지우지 않고 숨긴다 (split_at 이 있으면 되돌린 것)
create table if not exists public.photo_duplicates (
  id                       uuid primary key default gen_random_uuid(),
  project_id               uuid not null references public.projects (id) on delete cascade,
  representative_photo_id  uuid not null references public.photos (id) on delete cascade,
  merged_photo_ids         uuid[] not null default '{}',
  split_at                 timestamptz,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);

-- proofs: 운영자가 올린 시안 (버전별)
create table if not exists public.proofs (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references public.projects (id) on delete cascade,
  version       integer not null,
  page_count    integer not null,
  pages         jsonb not null default '[]',     -- [{ no, image_path }]
  arrived_at    timestamptz not null default now(),
  status        text not null default 'awaiting' check (status in ('awaiting', 'revising', 'confirmed', 'printing')),
  confirmed_at  timestamptz,
  confirmed_by  text check (confirmed_by in ('customer', 'auto')),
  printing_at   timestamptz,
  reminders     jsonb not null default '[]',     -- D+3 · D+6 · D+7 발송 기록 (자동 확정 전 최소 3번)
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (project_id, version)
);

-- proof_revisions: 시안 수정 요청 (2회 무료)
create table if not exists public.proof_revisions (
  id             uuid primary key default gen_random_uuid(),
  project_id     uuid not null references public.projects (id) on delete cascade,
  proof_id       uuid not null references public.proofs (id) on delete cascade,
  proof_version  integer not null,
  pages          integer[] not null,
  chips          text[] not null default '{}',
  message        text,
  fee            integer not null default 0 check (fee >= 0),
  created_at     timestamptz not null default now()
);

-- intake_records: 원본 인수 기록 (원본 수거형) — 입력은 운영자
create table if not exists public.intake_records (
  id                  uuid primary key default gen_random_uuid(),
  project_id          uuid not null unique references public.projects (id) on delete cascade,
  kit_barcode         text not null,
  sent_count          integer not null,
  received_count      integer,
  arrived_at          timestamptz,
  arrival_photo_path  text,
  storage_location    text,
  handler             text,
  condition_logs      jsonb not null default '[]',   -- [{ step, note, at }]
  return_carrier      text,
  return_tracking_no  text,
  return_expected_at  timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

-- project_media: 목소리 · 영상 (QR 콘텐츠). 등록은 제작 파트, 내 기록은 조회만
create table if not exists public.project_media (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references public.projects (id) on delete cascade,
  kind          text not null check (kind in ('voice', 'video')),
  title         text not null,
  file_path     text,
  duration_sec  integer not null,
  page_no       integer,
  created_at    timestamptz not null default now()
);

-- family_members: 호칭 그대로 (실명 강제 안 함)
alter table public.family_members add column if not exists photo_path text;

-- anniversaries: 기념일 (홈 D-day 배너 · 기념일 제안의 기준)
create table if not exists public.anniversaries (
  id                  uuid primary key default gen_random_uuid(),
  owner_id            uuid not null references public.users (id) on delete cascade,
  name                text not null,
  month               integer not null check (month between 1 and 12),
  day                 integer not null check (day between 1 and 31),
  year                integer,                          -- 매년 반복이면 null
  repeat_yearly       boolean not null default true,
  family_member_id    uuid references public.family_members (id) on delete set null,
  notify_days_before  integer[] not null default '{14,7}',
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

-- notification_settings / storage_settings: 사용자당 1행
create table if not exists public.notification_settings (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null unique references public.users (id) on delete cascade,
  order_progress  boolean not null default true,
  proof_arrived   boolean not null default true,
  anniversary     boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists public.storage_settings (
  id                     uuid primary key default gen_random_uuid(),
  user_id                uuid not null unique references public.users (id) on delete cascade,
  keep_originals         boolean not null default false,
  retention_base_at      timestamptz not null default now(),  -- 여기서 90일 뒤 원본 삭제
  review_consent         boolean not null default false,
  deletion_requested_at  timestamptz,                         -- 요청 + 7일 유예 후 삭제
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

alter table public.project_status_histories enable row level security;
alter table public.photo_duplicates         enable row level security;
alter table public.proofs                   enable row level security;
alter table public.proof_revisions          enable row level security;
alter table public.intake_records           enable row level security;
alter table public.project_media            enable row level security;
alter table public.anniversaries            enable row level security;
alter table public.notification_settings    enable row level security;
