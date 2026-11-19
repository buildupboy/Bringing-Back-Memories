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
--   anniversaries   기념일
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
