-- =====================================================================
-- RE — Supabase schema (뼈대 / 확정 전)
--
-- 공통 규칙
--   * PK 는 uuid  (default gen_random_uuid())
--   * 시간은 timestamptz  (created_at / updated_at, default now())
--   * 금액은 integer, 단위는 원(KRW). 소수점·numeric 쓰지 않는다.
--   * 상태값은 text + CHECK 제약. (Postgres enum 타입 쓰지 않는다 — 값 추가가 번거로움)
--   * 컬럼명은 snake_case. FK 컬럼은 <대상>_id.
--   * 모든 테이블에 RLS 를 켠다. 백엔드는 service_role 키로 접근하므로 RLS 를 우회한다.
--     프론트(anon 키)에서 직접 테이블에 접근해야 하는 경우에만 policy 를 추가한다.
--
-- 이 파일을 바꾸면 PR 에 반드시 적고, 팀에 먼저 공유할 것.
-- =====================================================================

-- ---------------------------------------------------------------------
-- users : auth.users 와 1:1 로 붙는 프로필
-- ---------------------------------------------------------------------
create table if not exists public.users (
  id          uuid primary key references auth.users (id) on delete cascade,
  nickname    text,
  phone       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
-- TODO: auth.users insert 시 public.users 를 자동 생성하는 trigger

-- ---------------------------------------------------------------------
-- family_members : 사용자가 등록한 가족 (기념일·책 주인공)
-- ---------------------------------------------------------------------
create table if not exists public.family_members (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references public.users (id) on delete cascade,
  name        text not null,
  relation    text,                       -- 예: 엄마, 할머니
  birthday    date,
  created_at  timestamptz not null default now()
);
-- TODO: 확정 후 컬럼 추가

-- ---------------------------------------------------------------------
-- projects : 하나의 제작물(책/앨범/키링)
-- ---------------------------------------------------------------------
create table if not exists public.projects (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null references public.users (id) on delete cascade,
  product_type  text not null
                check (product_type in ('photo-album', 'recipe-book', 'letter-book', 'nfc-keyring')),
  title         text not null default '',
  status        text not null default 'draft'
                check (status in ('draft', 'collecting', 'restoring', 'editing', 'ordered', 'completed')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
-- TODO: 판형·페이지 수·표지 옵션 등 상품별 옵션 컬럼 (jsonb 로 갈지 결정 필요)

-- ---------------------------------------------------------------------
-- project_members : 가족 공동 수집 참여자
-- ---------------------------------------------------------------------
create table if not exists public.project_members (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects (id) on delete cascade,
  user_id     uuid not null references public.users (id) on delete cascade,
  role        text not null default 'contributor'
              check (role in ('owner', 'editor', 'contributor')),
  joined_at   timestamptz not null default now(),
  unique (project_id, user_id)
);

-- ---------------------------------------------------------------------
-- invite_links : 가족 초대 링크
-- ---------------------------------------------------------------------
create table if not exists public.invite_links (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects (id) on delete cascade,
  token       text not null unique,
  created_by  uuid not null references public.users (id) on delete cascade,
  expires_at  timestamptz not null,
  created_at  timestamptz not null default now()
);
-- TODO: 최대 사용 횟수 / 사용 여부 컬럼

-- ---------------------------------------------------------------------
-- photos : 업로드 원본 + 복원본 (파일은 Storage, 여기엔 경로만)
-- ---------------------------------------------------------------------
create table if not exists public.photos (
  id             uuid primary key default gen_random_uuid(),
  project_id     uuid not null references public.projects (id) on delete cascade,
  uploader_id    uuid references public.users (id) on delete set null,   -- 탈퇴해도 사진은 남긴다
  original_path  text not null,           -- Storage 경로
  restored_path  text,
  status         text not null default 'uploaded'
                 check (status in ('uploaded', 'restoring', 'restored', 'failed')),
  caption        text,
  created_at     timestamptz not null default now()
);
-- TODO: 촬영 시기·인물 태그 등 메타데이터 컬럼

-- ---------------------------------------------------------------------
-- orders : 주문 / 결제
-- ---------------------------------------------------------------------
create table if not exists public.orders (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.projects (id) on delete restrict,
  user_id      uuid not null references public.users (id) on delete restrict,
  amount       integer not null check (amount >= 0),   -- 원
  status       text not null default 'pending'
               check (status in ('pending', 'paid', 'producing', 'shipped', 'delivered', 'cancelled')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
-- TODO: 결제 PG 연동 필드(payment_key 등), 배송지 컬럼

-- ---------------------------------------------------------------------
-- TODO: 아직 설계 전인 테이블
--   products        상품 마스터 (홈 상품 카드 / 상품 상세)  ← 현재 product.repository.js 는 목업
--   recipes         레시피북 항목
--   letters         서간집 항목
--   nfc_tags        NFC 키링 ↔ 콘텐츠 매핑
--   anniversaries   기념일  ← 아래 [초안] 내 기록 · MY 파트에 설계
--   shelf_items     책장 (완성본) — projects.status = 'completed' 로 대체 가능한지 검토
-- ---------------------------------------------------------------------

-- RLS
alter table public.users           enable row level security;
alter table public.family_members  enable row level security;
alter table public.projects        enable row level security;
alter table public.project_members enable row level security;
alter table public.invite_links    enable row level security;
alter table public.photos          enable row level security;
alter table public.orders          enable row level security;
-- TODO: 프론트에서 직접 읽어야 하는 테이블이 생기면 policy 추가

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
alter table public.storage_settings         enable row level security;

-- ---------------------------------------------------------------------
-- [추가 제안] shipping_addresses : 배송지 관리 (MY · 결제 화면) — 노션 DB 통합본 33
--   주문은 이 테이블을 FK 로 가리키지 않고 결제할 때 받는 분 · 주소를 복사(스냅샷)해 둔다.
-- ---------------------------------------------------------------------
create table if not exists public.shipping_addresses (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.users (id) on delete cascade,
  label            text check (char_length(label) <= 12),
  recipient_name   text not null check (char_length(recipient_name) between 1 and 20),
  recipient_phone  text not null check (recipient_phone ~ '^01[016789]-[0-9]{3,4}-[0-9]{4}$'),
  zip_code         text,
  address          text not null check (char_length(address) between 5 and 120),
  address_detail   text check (char_length(address_detail) <= 60),
  delivery_memo    text check (char_length(delivery_memo) <= 50),
  is_default       boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create unique index if not exists shipping_addresses_one_default on public.shipping_addresses (user_id) where is_default;
create index if not exists shipping_addresses_user_created on public.shipping_addresses (user_id, created_at desc);
alter table public.shipping_addresses enable row level security;
