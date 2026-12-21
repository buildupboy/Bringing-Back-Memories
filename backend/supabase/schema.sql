-- =====================================================================
-- RE  schema.sql
-- 5개 파트 통합 DB 스키마 (76 tables) + 장바구니 2개 = 78 tables
-- 기준 문서: 3차 발표 > DB Entity 통합본 (1)
-- DB: Supabase (PostgreSQL)
--
-- 사용법
--   Supabase 대시보드 > SQL Editor 에 전체 붙여넣고 Run
--   여러 번 실행해도 됩니다 (맨 위 DROP 이 전부 지우고 다시 만듭니다)
--
-- 규칙
--   PK      uuid default gen_random_uuid()
--   시간    timestamptz
--   금액    integer (원 단위)
--   상태값  text + CHECK (소문자 snake_case)
--   파일    bucket + path 두 컬럼 (media_assets 안 씀)
-- =====================================================================


-- =====================================================================
-- 0. 초기화 — 다시 실행할 수 있게 전부 삭제
-- =====================================================================
drop table if exists
  cart_items, product_options,
  ai_review_queue, recommendation_items, recommendations,
  anniversary_suggestions, anniversaries, auto_pay_settings,
  point_transactions, user_coupons, defect_reports, shipments,
  payments, order_items, orders, estimates, digital_share_members,
  deliverables, intake_records, proof_revisions, proofs, page_slots,
  highlight_clips, qr_items, qr_codes, book_pages, book_specs,
  letter_files, letters, quotes, tips, recipe_stories, edit_logs,
  measure_expression_dict, source_conflicts, field_source_refs,
  recipe_steps, ingredients, restoration_results, processing_jobs,
  recipe_handwriting_layouts, handwriting_pages, upload_sessions,
  source_segments, sources, photo_memories, photo_people,
  photo_duplicates, recipes, chapters, photos, project_members,
  invite_links, project_status_histories, keyrings, integrated_books, letter_books,
  recipe_books, photo_albums, projects, coupons,
  season_guide_progress, season_guides, home_prompts,
  showcase_book_pages, showcase_books, story_likes, story_views,
  showcase_stories, search_histories, notifications, payment_methods,
  project_schedules, handwriting_profiles, nfc_memories,
  storage_settings, notification_settings, family_members, users
cascade;


-- =====================================================================
-- 1. 계정 · 공통                                          [페이지 01, 28]
-- =====================================================================

create table users (
  id uuid primary key references auth.users(id) on delete cascade,
  name text,
  email text,
  phone text,
  profile_image_bucket text,
  profile_image_path text,
  tutorial_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table family_members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  display_name text not null,
  relation text,
  profile_photo_id uuid,                      -- FK → photos (아래 ALTER)
  created_at timestamptz not null default now()
);
create index on family_members (user_id);

create table notification_settings (
  user_id uuid primary key references users(id) on delete cascade,
  order_progress boolean not null default true,
  proof_arrived boolean not null default true,
  anniversary boolean not null default true,
  storage_expiry boolean not null default true,
  point_expiry boolean not null default true,
  family_upload boolean not null default true,
  marketing boolean not null default false,
  updated_at timestamptz not null default now()
);

create table storage_settings (
  user_id uuid primary key references users(id) on delete cascade,
  keep_originals boolean not null default false,
  retention_days int not null default 90,
  scheduled_delete_at date,
  expiry_notified_at timestamptz,
  review_consent boolean not null default false,
  delete_requested_at timestamptz,
  delete_grace_until date,
  updated_at timestamptz not null default now()
);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  type text not null,
  event text not null,
  title text not null,
  body text,
  target_screen text,
  target_id uuid,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on notifications (user_id, created_at desc);
create index on notifications (user_id) where read_at is null;


-- =====================================================================
-- 2. 서간집 · NFC 보조                                     [페이지 18]
--    nfc_memories 는 projects 아래가 아니라 users 직속입니다
--    (하나의 콘텐츠를 여러 키링 주문에 연결할 수 있어야 하므로)
-- =====================================================================

create table nfc_memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  title text not null,
  description text,
  content_type text not null check (content_type in ('audio','video')),
  bucket text not null,
  path text not null,
  duration_sec numeric check (duration_sec is null or duration_sec >= 0),
  page_style jsonb,
  access_mode text not null default 'link' check (access_mode in ('link','passcode')),
  passcode_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (access_mode <> 'passcode' or passcode_hash is not null)
);
create index on nfc_memories (user_id, created_at desc);

create table handwriting_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  name text not null,
  font_bucket text,
  font_path text,
  status text not null default 'pending' check (status in ('pending','ready','failed')),
  created_at timestamptz not null default now()
);
create index on handwriting_profiles (user_id);


-- =====================================================================
-- 3. 정기 제작 · 결제 수단                                 [페이지 06, 25]
-- =====================================================================

create table project_schedules (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references users(id),
  subject_name text not null,
  start_date date not null,
  frequency text not null
    check (frequency in ('monthly','quarterly','half_yearly','yearly')),
  first_year int not null,
  notification_enabled boolean not null default false,
  status text not null default 'active' check (status in ('active','paused','ended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on project_schedules (owner_user_id, status);

create table payment_methods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  method_type text not null check (method_type in ('card','easy_pay')),
  brand text not null,
  last4 char(4),                              -- 카드번호는 저장하지 않습니다
  billing_key text not null,                  -- PG 빌링키만 보관
  is_default boolean not null default false,
  expires_at date,
  created_at timestamptz not null default now()
);
create unique index on payment_methods (user_id) where is_default = true;


-- =====================================================================
-- 4. 홈 · 운영자 콘텐츠                            [페이지 29, 30, 31]
--    사용자 데이터와 섞지 않습니다
-- =====================================================================

create table showcase_stories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  product_type text not null,
  title text not null,
  family_label text,
  summary text,
  body text,
  interview_quote text,
  interview_by text,
  video_path text,
  subtitle_path text,
  thumbnail_path text,
  duration_sec int,
  consent_at timestamptz,                     -- 고객 동의 없으면 공개 불가
  status text not null default 'draft' check (status in ('draft','published')),
  display_order int not null default 0,
  created_at timestamptz not null default now(),
  check (status <> 'published' or consent_at is not null)
);

create table story_views (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  story_id uuid not null references showcase_stories(id) on delete cascade,
  watched_sec int not null default 0,
  is_completed boolean not null default false,
  viewed_at timestamptz not null default now()
);
create index on story_views (user_id, story_id);

create table story_likes (
  user_id uuid not null references users(id) on delete cascade,
  story_id uuid not null references showcase_stories(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, story_id)
);

create table showcase_books (
  id uuid primary key default gen_random_uuid(),
  story_id uuid references showcase_stories(id) on delete cascade,
  product_type text not null,
  title text not null,
  spec_chips jsonb,
  page_count int,
  item_count int,
  material_counts jsonb
);

create table showcase_book_pages (
  id uuid primary key default gen_random_uuid(),
  showcase_book_id uuid not null references showcase_books(id) on delete cascade,
  page_label text,
  image_path text not null,
  is_public boolean not null default true,
  sort_order int not null default 0
);

create table home_prompts (
  id uuid primary key default gen_random_uuid(),
  product_type text not null,
  chip_label text,
  question text not null,
  answer_hint text,
  before_image_path text,
  after_image_path text,
  steps jsonb,
  display_order int not null default 0,
  is_active boolean not null default true
);

create table season_guides (
  id uuid primary key default gen_random_uuid(),
  season_label text not null,
  title text not null,
  target_date date,
  starts_on date not null,
  ends_on date not null,
  product_type text,
  checklist jsonb not null default '[]',
  questions jsonb,
  is_active boolean not null default true,
  check (ends_on >= starts_on)
);

create table season_guide_progress (
  user_id uuid not null references users(id) on delete cascade,
  season_guide_id uuid not null references season_guides(id) on delete cascade,
  checked_items jsonb not null default '[]',
  updated_at timestamptz not null default now(),
  primary key (user_id, season_guide_id)
);

create table search_histories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  query text not null,
  searched_at timestamptz not null default now()
);
create index on search_histories (user_id, searched_at desc);

create table coupons (
  id uuid primary key default gen_random_uuid(),
  code text unique,
  name text not null,
  discount_type text not null check (discount_type in ('amount','percent')),
  discount_value int not null check (discount_value > 0),
  max_discount int,
  min_order_amount int not null default 0,
  applicable_product_types jsonb,
  reorder_only boolean not null default false,
  issue_reason text not null
    check (issue_reason in ('signup','first_order','family_invite','review','manual','event')),
  valid_days int not null default 90,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);


-- =====================================================================
-- 5. projects — 기준 테이블                                [페이지 02]
--    상품 4종이 모두 이 테이블을 씁니다
--    cover_photo_id / order_id 는 순환 참조라 맨 아래 ALTER 에서 겁니다
-- =====================================================================

create table projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id),
  product_type text not null
    check (product_type in ('photobook','recipebook','letterbook','integratedbook','keyring')),
  title text not null,
  status text not null default 'draft'
    check (status in ('draft','collecting','in_production','awaiting_customer',
                      'revising','confirmed','printing','shipping','completed','canceled')),
  current_step int not null default 0,
  total_steps int not null default 7,
  estimated_arrival_at date,
  cover_photo_id uuid,                        -- FK → photos (아래 ALTER)
  source_project_id uuid references projects(id),
  reorder_type text check (reorder_type in ('extra_copy','digital_to_print','revision')),
  order_id uuid,                              -- FK → orders (아래 ALTER)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on projects (user_id, status, updated_at desc);
create index on projects (source_project_id);


-- =====================================================================
-- 6. 상품별 1:1 상세                                       [페이지 05]
-- =====================================================================

create table photo_albums (
  project_id uuid primary key references projects(id) on delete cascade,
  schedule_id uuid references project_schedules(id),
  edition_no int,
  album_type text not null default 'once' check (album_type in ('once','recurring')),
  intake_type text not null default 'mobile' check (intake_type in ('mobile','pickup')),
  restore_scope text not null default 'basic' check (restore_scope in ('none','basic','expert')),
  collection_start date,
  collection_end date,
  check (collection_end is null or collection_start is null
         or collection_end >= collection_start)
);

create table recipe_books (
  project_id uuid primary key references projects(id) on delete cascade,
  target_recipe_count int not null default 20,
  target_date date,
  storage_until date not null default (current_date + interval '5 years')
);

create table letter_books (
  project_id uuid primary key references projects(id) on delete cascade,
  template_key text not null default 'classic',
  published_layout jsonb,
  published_at timestamptz
);

create table integrated_books (
  project_id uuid primary key references projects(id) on delete cascade,
  composition_path text not null,
  page_count int not null check (page_count >= 20 and page_count <= 500),
  updated_at timestamptz not null default now()
);

create table keyrings (
  project_id uuid primary key references projects(id) on delete cascade,
  memory_id uuid not null references nfc_memories(id),
  shape text not null,
  color text not null,
  material text not null,
  quantity int not null check (quantity >= 1),
  public_token text unique                    -- 발급 후 불변
);


-- =====================================================================
-- 7. 프로젝트 진행 · 참여자                          [페이지 03, 04]
-- =====================================================================

create table project_status_histories (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  step_no int not null,
  step_key text not null,
  label text not null,
  state text not null default 'pending' check (state in ('pending','in_progress','done')),
  detail text,
  requires_customer boolean not null default false,
  expected_at date,
  started_at timestamptz,
  completed_at timestamptz,
  unique (project_id, step_no)
);
create index on project_status_histories (project_id, step_no);
create index on project_status_histories (requires_customer, state)
  where requires_customer = true;

create table invite_links (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  purpose text not null default 'collect'
    check (purpose in ('collect','source_request','view')),
  token_hash text not null unique,            -- 원문 토큰은 저장하지 않습니다
  target_member_id uuid,
  message text,
  created_by uuid not null references users(id),
  status text not null default 'active'
    check (status in ('active','revoked','expired','uploaded')),
  expires_at timestamptz not null,
  max_uploads int,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index on invite_links (token_hash);

create table project_members (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  user_id uuid references users(id),           -- 비로그인 업로더면 null
  invite_link_id uuid references invite_links(id),
  display_name text not null,
  role text not null default 'contributor'
    check (role in ('owner','contributor','viewer')),
  invite_status text not null default 'invited'
    check (invite_status in ('invited','joined')),
  photo_count int not null default 0,
  joined_at timestamptz
);
create index on project_members (project_id);


-- =====================================================================
-- 8. 사진                                                  [페이지 07]
--    album_photos + photos + photo + photo_metadata 를 합친 테이블
-- =====================================================================

create table photos (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  recipe_id uuid,                             -- FK → recipes (아래 ALTER)
  uploaded_by_member_id uuid not null references project_members(id),
  share_link_id uuid references invite_links(id),
  contributor_name text,
  original_bucket text not null,
  original_path text not null,
  file_name text not null,
  mime_type text not null,
  file_size bigint not null check (file_size > 0),
  width int,
  height int,
  sha256 char(64),                            -- UNIQUE 걸지 않습니다
  phash text,
  duplicate_group_key text,
  source_method text not null default 'upload'
    check (source_method in ('upload','shared','scan')),
  selection_status text not null default 'collected'
    check (selection_status in ('collected','included','excluded')),
  sort_order int,
  origin text not null default 'upload'
    check (origin in ('upload','camera','video_capture','scan')),
  source_id uuid,                             -- FK → sources (아래 ALTER)
  timestamp_ms int,
  category text check (category in ('finished','process','family')),
  title text,
  taken_on date,                              -- 자동 묶음 · 연도별 보기 기준
  place text,
  people_text text,
  description text,
  print_quality text not null default 'large'
    check (print_quality in ('large','medium','small_only')),
  created_at timestamptz not null default now()
);
create index on photos (project_id, selection_status);
create index on photos (project_id, sha256);
create index on photos (project_id, taken_on);
create index on photos (recipe_id);

create table photo_duplicates (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  group_id uuid not null,
  photo_id uuid not null references photos(id) on delete cascade,
  representative_photo_id uuid not null references photos(id),
  similarity numeric not null check (similarity between 0 and 1),
  merged_by text not null default 'auto' check (merged_by in ('auto','user')),
  split_at timestamptz,                       -- 「따로 두기」로 되돌린 시각
  created_at timestamptz not null default now()
);
create index on photo_duplicates (project_id, group_id);

create table photo_people (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid not null references photos(id) on delete cascade,
  family_member_id uuid not null references family_members(id) on delete cascade,
  tagged_by text not null default 'user' check (tagged_by in ('user','ai')),
  confidence numeric,
  created_at timestamptz not null default now(),
  unique (photo_id, family_member_id)
);

create table photo_memories (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid not null references photos(id) on delete cascade,
  question_key text not null,
  question_text_snapshot text not null,       -- 질문 문구가 바뀌어도 당시 것 보존
  answer text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (photo_id, question_key)
);
create index on photo_memories (photo_id);


-- =====================================================================
-- 9. 자료 — 영상 · 음성 · 손글씨 · 글                [페이지 10, 12]
-- =====================================================================

create table sources (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  recipe_id uuid,                             -- FK → recipes (아래 ALTER)
  photo_id uuid references photos(id) on delete cascade,
  type text not null check (type in ('video','voice','handwriting','text_qa','studio')),
  uploader_member_id uuid not null references project_members(id),
  file_bucket text,
  file_path text,
  duration_sec numeric check (duration_sec is null or duration_sec >= 0),
  size_bytes bigint,
  mime_type text,
  sort_order int not null default 0,
  process_status text not null default 'uploading'
    check (process_status in ('uploading','uploaded','processing','done','failed')),
  quality_flags jsonb,
  priority int not null default 0,            -- 글·손글씨 > 음성 > 영상
  extracted_json jsonb,
  transcript text,
  transcript_source text check (transcript_source in ('manual','stt')),
  question_key text,
  use_as_qr boolean not null default false,
  use_as_caption boolean not null default false,
  created_at timestamptz not null default now()
);
create index on sources (project_id, type);
create index on sources (photo_id);

create table source_segments (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references sources(id) on delete cascade,
  start_ms int not null,
  end_ms int not null,
  scene_type text not null default 'unclassified'
    check (scene_type in ('ingredient_intro','cooking','done','message',
                          'unclassified','question_answer')),
  description text,
  question_key text,
  user_edited boolean not null default false, -- true면 AI 재분석이 덮어쓰지 않음
  ai_confidence numeric,
  check (end_ms > start_ms)
);
create index on source_segments (source_id);

create table upload_sessions (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references sources(id) on delete cascade,
  uploaded_bytes bigint not null default 0,
  total_bytes bigint not null,
  chunk_size int not null,
  status text not null default 'active'
    check (status in ('active','paused','done','failed')),
  wifi_confirmed boolean not null default false
);

create table handwriting_pages (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references sources(id) on delete cascade,
  page_no int not null check (page_no >= 1),
  original_bucket text not null,
  original_path text not null,
  corrected_bucket text,
  corrected_path text,
  ocr_lines jsonb not null default '[]',
  uncertain_words jsonb,                      -- 읽기 어려운 단어는 사용자에게 묻습니다
  resolution_ok boolean not null default true,
  unique (source_id, page_no)
);


-- =====================================================================
-- 10. 레시피                                   [페이지 13, 14, 15, 16]
-- =====================================================================

create table chapters (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  name text not null,
  sort_order int not null default 0,
  auto_classified boolean not null default false
);

create table recipes (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  chapter_id uuid references chapters(id),
  title text not null,
  alias text,                                 -- 가족이 부르는 별칭
  author_member_id uuid references project_members(id),
  servings int not null default 4,
  prep_minutes int,
  cook_minutes int,
  substitutes text,
  status text not null default 'draft'
    check (status in ('draft','needs_review','done','waiting','studio_planned')),
  pending_review_count int not null default 0, -- 0보다 크면 주문을 막습니다
  sort_order int not null default 0,
  cover_photo_id uuid references photos(id),
  created_by uuid not null references users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on recipes (project_id, chapter_id, sort_order);

create table recipe_handwriting_layouts (
  recipe_id uuid primary key references recipes(id) on delete cascade,
  mode text not null default 'both' check (mode in ('both','original_only','refined_only'))
);

create table ingredients (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references recipes(id) on delete cascade,
  name text not null,
  original_text text,                         -- 「한 바퀴」 원문 보존
  amount numeric,
  unit text,
  ai_estimated boolean not null default false,
  status text not null default 'ai_estimated'
    check (status in ('ai_estimated','needs_review','approved','edited',
                      'family_requested','conflict')),
  locked boolean not null default false,      -- true면 합치기가 값을 못 바꿉니다
  include_original_in_book boolean not null default false,
  note_other_value text,
  origin_tag text not null default 'from_source'
    check (origin_tag in ('from_source','new_added')),
  sort_order int not null default 0,
  approved_by uuid references users(id),
  approved_at timestamptz
);
create index on ingredients (recipe_id, sort_order);
create index on ingredients (recipe_id, status);

create table recipe_steps (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references recipes(id) on delete cascade,
  step_no int not null,
  text text not null,
  heat_level text check (heat_level in ('high','medium','low')),
  duration_sec int,
  time_needs_check boolean not null default false,
  ai_low_confidence boolean not null default false,
  primary_segment_id uuid references source_segments(id),
  locked boolean not null default false,
  unique (recipe_id, step_no)
);

create table field_source_refs (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('ingredient','step','tip','quote')),
  target_id uuid not null,
  source_id uuid not null references sources(id) on delete cascade,
  segment_id uuid references source_segments(id),
  timestamp_ms int,
  handwriting_page_id uuid references handwriting_pages(id),
  line_no int,
  raw_text text not null,
  raw_value numeric,
  raw_unit text
);
create index on field_source_refs (target_type, target_id);

create table source_conflicts (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references recipes(id) on delete cascade,
  ingredient_id uuid not null references ingredients(id) on delete cascade,
  ref_a_id uuid not null references field_source_refs(id),
  ref_b_id uuid not null references field_source_refs(id),
  diff_ratio numeric not null,                -- 20% 이상이면 충돌
  resolution text check (resolution in ('pick_a','pick_b','custom','both_noted')),
  resolved_value numeric,
  resolved_unit text,
  resolved_by uuid references users(id),
  resolved_at timestamptz
);

create table measure_expression_dict (
  id uuid primary key default gen_random_uuid(),
  expression text not null,                   -- 한 바퀴, 솔솔, 한 줌
  context_item text,
  default_amount numeric not null,
  unit text not null,
  note text,
  source text not null default 'seed'
    check (source in ('seed','user_correction_agg')),
  updated_by uuid references users(id),
  unique (expression, context_item)
);

create table edit_logs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  target_type text not null,
  target_id uuid not null,
  field text not null,
  old_value text,
  new_value text,
  edited_by uuid not null references users(id),
  edited_at timestamptz not null default now()
);
create index on edit_logs (project_id, edited_at desc);

create table recipe_stories (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null unique references recipes(id) on delete cascade,
  title text,
  body text,
  tone text not null default 'warm'
    check (tone in ('warm','plain','cheerful','original')),
  draft_source text not null default 'ai' check (draft_source in ('ai','user','voice')),
  found_quote_source_id uuid references sources(id),
  updated_at timestamptz not null default now()
);

create table tips (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references recipes(id) on delete cascade,
  text text not null,
  source_ref_id uuid references field_source_refs(id),
  is_secret boolean not null default false
);

create table quotes (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references recipes(id) on delete cascade,
  text text not null,
  speaker_member_id uuid references project_members(id),
  source_id uuid references sources(id),
  timestamp_ms int,
  selected_for_book boolean not null default false
);


-- =====================================================================
-- 11. 서간집                                               [페이지 17]
-- =====================================================================

create table letters (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  source_type text not null check (source_type in ('physical','digital')),
  input_method text not null
    check (input_method in ('camera','gallery','collection',
                            'screenshot','pasted_text','written')),
  title text,
  sender text,
  recipient text,
  letter_date date,
  original_text text,
  confirmed_text text,
  display_mode text not null default 'original_with_text'
    check (display_mode in ('original','original_with_text','plain_text','handwriting_font')),
  font_key text,
  font_profile_id uuid references handwriting_profiles(id),
  sort_order int not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on letters (project_id, sort_order);

create table letter_files (
  id uuid primary key default gen_random_uuid(),
  letter_id uuid not null references letters(id) on delete cascade,
  file_role text not null check (file_role in ('original','restored')),
  bucket text not null,
  path text not null,
  page_number int not null check (page_number >= 1),
  side text check (side in ('front','back')),
  created_at timestamptz not null default now()
);
create index on letter_files (letter_id, page_number);


-- =====================================================================
-- 12. AI 작업 · 복원                                       [페이지 11]
--     세 파트의 작업 테이블을 job_type 으로 통합
-- =====================================================================

create table processing_jobs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  source_id uuid references sources(id) on delete cascade,
  recipe_id uuid references recipes(id) on delete cascade,
  letter_id uuid references letters(id) on delete cascade,
  job_type text not null
    check (job_type in ('transcribe','extract','segment','quality_check',
                        'ocr','merge','story_draft','highlight','restore')),
  status text not null default 'queued' check (status in ('queued','running','done','failed')),
  options jsonb not null default '{}',
  current_step int not null default 0,
  total_count int not null default 0,
  completed_count int not null default 0,
  eta_sec int,
  error_code text,
  error_message text,
  result_data jsonb,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  check (completed_count <= total_count)
);
create index on processing_jobs (project_id, job_type, status);

create table restoration_results (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references processing_jobs(id) on delete cascade,
  photo_id uuid not null references photos(id) on delete cascade,
  status text not null default 'requested'
    check (status in ('requested','processing','completed','failed')),
  restored_bucket text,                       -- 원본은 절대 수정하지 않습니다
  restored_path text,
  chosen boolean not null default false,
  error_code text,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (job_id, photo_id)
);


-- =====================================================================
-- 13. 책 구성 · QR                                   [페이지 19, 23]
-- =====================================================================

create table book_specs (
  project_id uuid primary key references projects(id) on delete cascade,
  size text not null check (size in ('square_210','a5','b5')),
  cover_type text not null default 'hard' check (cover_type in ('hard','soft','cloth')),
  cover_style text not null default 'classic'
    check (cover_style in ('classic','modern','vintage')),
  cover_design text not null default 'photo'
    check (cover_design in ('photo','handwriting','minimal')),
  paper text not null default 'matte' check (paper in ('matte','gloss','cream')),
  cover_title text,
  cover_photo_id uuid references photos(id),
  page_count int not null check (page_count > 0),
  est_price int,
  revision int not null default 1,
  confirmed_at timestamptz,
  updated_at timestamptz not null default now()
);

create table book_pages (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  page_no int not null,
  spread_no int,
  page_type text not null default 'content'
    check (page_type in ('cover','intro','toc','chapter_cover','content','family','epilogue')),
  recipe_id uuid references recipes(id),
  chapter_id uuid references chapters(id),
  template_key text not null default 'one',
  user_edited boolean not null default false, -- true면 자동 배치가 덮어쓰지 않음
  safe_area_ok boolean not null default true,
  unique (project_id, page_no)
);

create table qr_codes (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  photo_id uuid references photos(id) on delete cascade,
  recipe_id uuid references recipes(id) on delete cascade,
  is_main boolean not null default false,
  placement text not null default 'photo'
    check (placement in ('recipe_page','step','story_page','photo')),
  step_no int,
  title text,
  delivery_mode text not null default 'full'
    check (delivery_mode in ('full','highlight','both')),
  visibility text not null default 'link_only'
    check (visibility in ('link_only','password')),
  password_hash text,
  allow_download boolean not null default false,
  short_code text not null unique,            -- 인쇄 후에도 불변
  status text not null default 'draft' check (status in ('draft','active','revoked')),
  expire_at date not null default (current_date + interval '5 years'),
  created_at timestamptz not null default now()
);
create index on qr_codes (project_id);
create index on qr_codes (photo_id);

create table qr_items (
  id uuid primary key default gen_random_uuid(),
  qr_code_id uuid not null references qr_codes(id) on delete cascade,
  item_type text not null
    check (item_type in ('highlight','video','voice','photo','revision')),
  source_id uuid references sources(id),
  photo_id uuid references photos(id),
  sort_order int not null default 0
);

create table highlight_clips (
  id uuid primary key default gen_random_uuid(),
  qr_code_id uuid not null references qr_codes(id) on delete cascade,
  source_id uuid not null references sources(id) on delete cascade,
  start_ms int not null,
  end_ms int not null,
  enabled boolean not null default true,      -- 켜진 구간 합계 180초 이하
  ai_recommended boolean not null default false,
  label text,
  sort_order int not null default 0,
  check (end_ms > start_ms)
);

create table page_slots (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references book_pages(id) on delete cascade,
  slot_index int not null check (slot_index >= 1),
  slot_type text not null default 'photo'
    check (slot_type in ('photo','text','quote','qr','handwriting')),
  photo_id uuid references photos(id),
  text_content text,
  crop_data jsonb not null default '{"scale":1,"x":0,"y":0}',
  qr_code_id uuid references qr_codes(id),
  caption text,
  warning text check (warning in ('low_res','out_of_safe','qr_too_small')),
  unique (page_id, slot_index)
);


-- =====================================================================
-- 14. 시안 · 원본 수거 · 완성물               [페이지 20, 21, 22]
-- =====================================================================

create table proofs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  version int not null default 1,
  page_count int not null,
  preview_bucket text not null,
  preview_path_prefix text not null,          -- 워터마크 들어간 미리보기
  print_file_path text,
  status text not null default 'draft'
    check (status in ('draft','sent','revising','confirmed','locked')),
  sent_at timestamptz,
  respond_due_at timestamptz,                 -- 도착 + 7일   (제안값)
  auto_confirm_at timestamptz,                -- 도착 + 10일  (제안값)
  reminder_sent_count int not null default 0, -- 자동 확정 전 최소 3회
  confirmed_at timestamptz,
  confirmed_by text check (confirmed_by in ('customer','auto')),
  cancelable_until timestamptz,               -- 확정 + 1시간  (제안값)
  free_revisions_left int not null default 2,
  created_at timestamptz not null default now(),
  unique (project_id, version)
);
create index on proofs (auto_confirm_at) where status = 'sent';

create table proof_revisions (
  id uuid primary key default gen_random_uuid(),
  proof_id uuid not null references proofs(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  requested_by uuid not null references users(id),
  page_no int,
  request_type text not null
    check (request_type in ('photo_replace','text_edit','reorder','crop','other')),
  content text not null,
  is_free boolean not null default true,
  extra_fee int,
  status text not null default 'requested'
    check (status in ('requested','in_progress','done','rejected')),
  requested_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table intake_records (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  requester_user_id uuid not null references users(id),
  name text not null,
  contact text not null,
  expected_count int not null check (expected_count > 0),
  note text,
  status text not null default 'requested'
    check (status in ('requested','kit_sent','in_transit','received','scanned','cancelled')),
  kit_barcode text,
  received_count int,
  count_mismatch boolean not null default false, -- 다르면 작업 전 연락
  arrival_photo_bucket text,
  arrival_photo_path text,
  storage_location text,
  handler_name text,
  return_tracking_no text,
  return_scheduled_at date,
  requested_at timestamptz not null default now(),
  received_at timestamptz,
  returned_at timestamptz
);
create index on intake_records (project_id);
create index on intake_records (status);

create table deliverables (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  type text not null
    check (type in ('digital_book','pdf','restored_photo_set','voice_set')),
  title text not null,
  page_count int,
  item_count int,
  viewer_slug text unique,                    -- 실물 QR과 디지털 뷰어가 공유
  visibility text not null default 'link_only'
    check (visibility in ('link_only','password')),
  password_hash text,
  file_bucket text,
  file_path text,
  is_editable boolean not null default false, -- 상품별 정책, 팀 결정 필요
  version int not null default 1,
  expire_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (visibility <> 'password' or password_hash is not null)
);
create index on deliverables (project_id);

create table digital_share_members (
  deliverable_id uuid not null references deliverables(id) on delete cascade,
  member_id uuid not null references project_members(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (deliverable_id, member_id)
);


-- =====================================================================
-- 15. 주문 · 결제                                    [페이지 24, 25]
--     결제 파트 단독 소유. 다른 파트는 조회만 합니다
-- =====================================================================

create table estimates (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  spec_revision int not null,
  status text not null default 'pending' check (status in ('pending','quoted','expired')),
  base_price int check (base_price >= 0),
  option_price int check (option_price >= 0),
  total_price int check (total_price >= 0),
  created_at timestamptz not null default now(),
  expires_at timestamptz
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id),
  user_id uuid not null references users(id),
  order_no text not null unique,              -- RE-2611-0042
  status text not null default 'created'
    check (status in ('created','paid','file_review','printing',
                      'binding','shipping','delivered','canceled')),
  subtotal int not null default 0,
  extra_qr_count int not null default 0,
  extra_qr_fee int not null default 0,
  coupon_discount int not null default 0,
  point_used int not null default 0,
  shipping_fee int not null default 0,
  total int not null default 0,               -- 금액 계산은 전부 서버에서
  print_file_path text,
  eta_date date,
  final_confirmed_at timestamptz,
  created_at timestamptz not null default now()
);
create index on orders (user_id, created_at desc);
create index on orders (project_id);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_type text not null
    check (product_type in ('photobook','recipebook','letterbook','integratedbook','keyring')),
  delivery_type text not null
    check (delivery_type in ('print','digital','print_digital')),
  quantity int not null check (quantity >= 1),
  unit_price int not null,
  options jsonb                               -- 주문 시점 사양 스냅샷
);

create table payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  pg_provider text not null,
  pg_tid text,
  amount int not null,
  status text not null default 'ready' check (status in ('ready','paid','failed','refunded')),
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create table shipments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  recipient_name text not null,
  phone text not null,
  address text not null,
  quantity int not null check (quantity >= 1),
  carrier text,
  tracking_no text,
  status text not null default 'preparing'
    check (status in ('preparing','shipped','delivered')),
  is_gift boolean not null default false,
  created_at timestamptz not null default now()
);

create table defect_reports (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  type text not null check (type in ('damage','print_defect')),
  photo_paths jsonb,
  status text not null default 'received' check (status in ('received','reviewing','resolved')),
  resolution text,
  created_at timestamptz not null default now()
);


-- =====================================================================
-- 16. 쿠폰 · 적립금 · 기념일                         [페이지 26, 27]
-- =====================================================================

create table user_coupons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  coupon_id uuid not null references coupons(id),
  status text not null default 'available' check (status in ('available','used','expired')),
  issued_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  used_order_id uuid references orders(id),
  source_project_id uuid references projects(id)  -- 가족 초대 쿠폰의 출처
);
create index on user_coupons (user_id, status, expires_at);

create table point_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  amount int not null,                        -- 적립 양수, 사용·소멸 음수
  balance_after int not null,
  type text not null
    check (type in ('earn_review','earn_family_upload','earn_reorder',
                    'use_order','expire','refund_restore')),
  label text not null,
  related_project_id uuid references projects(id),
  related_order_id uuid references orders(id),
  expires_at date,                            -- 적립 건만. 기본 1년 (제안값)
  created_at timestamptz not null default now()
);
create index on point_transactions (user_id, created_at desc);
create index on point_transactions (user_id, expires_at) where amount > 0;

create table auto_pay_settings (
  user_id uuid primary key references users(id) on delete cascade,
  enabled boolean not null default false,
  payment_method_id uuid references payment_methods(id),
  limit_amount int not null default 50000,    -- 1회 결제 한도 (제안값)
  updated_at timestamptz not null default now()
);

create table anniversaries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  name text not null,
  date date not null,
  repeat_yearly boolean not null default true,
  target_family_member_id uuid references family_members(id),
  notify_days_before jsonb not null default '[30,14,7]',
  created_at timestamptz not null default now()
);
create index on anniversaries (user_id, date);

create table anniversary_suggestions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  anniversary_id uuid not null references anniversaries(id) on delete cascade,
  product_type text not null,
  proposed_project_id uuid references projects(id),  -- 미리 만들어 둔 프로젝트
  selected_photo_ids jsonb not null default '[]',
  preview_paths jsonb not null default '[]',
  price int not null,
  deliver_by date not null,
  notify_at date not null,                    -- 제작 기간 역산
  status text not null default 'preparing'
    check (status in ('preparing','sent','ordered','dismissed','expired')),
  dismissed_until date,
  created_at timestamptz not null default now()
);
create index on anniversary_suggestions (user_id, status, notify_at);


-- =====================================================================
-- 17. 홈 추천 · 운영                                 [페이지 31, 32]
-- =====================================================================

create table recommendations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  type text not null check (type in ('photo_group','recipe_notes','letters','voice')),
  title text not null,
  reason text,
  product_type text not null,
  item_count int not null default 0,
  restore_count int,
  anniversary_id uuid references anniversaries(id),
  status text not null default 'active'
    check (status in ('active','dismissed','started','expired')),
  hidden_until date,
  started_project_id uuid references projects(id),
  score numeric not null default 0,
  created_at timestamptz not null default now()
);
create index on recommendations (user_id, status, score desc);

create table recommendation_items (
  recommendation_id uuid not null references recommendations(id) on delete cascade,
  item_id uuid not null,                      -- photos / letters / sources 중 하나
  item_table text not null check (item_table in ('photos','letters','sources')),
  is_excluded boolean not null default false,
  needs_restore boolean not null default false,
  sort_order int not null default 0,
  primary key (recommendation_id, item_id)
);

create table ai_review_queue (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  recipe_id uuid references recipes(id) on delete cascade,
  reason text not null
    check (reason in ('low_confidence','user_request','proxy_production')),
  confidence numeric,
  assigned_to uuid references users(id),
  status text not null default 'waiting' check (status in ('waiting','in_progress','done')),
  note text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index on ai_review_queue (status, created_at);


-- =====================================================================
-- 17-1. 장바구니                                [통합본 이후 추가 · 연수]
--   cart_items      : 장바구니에 담긴 책 (프로젝트 1개 = 1줄)
--   product_options : 품목 기본가 · 옵션 추가금 (운영자가 seed 로 넣는다)
--   가격은 cart_items 에 저장하지 않는다. 열 때마다 계산한다 (cart.service.js)
-- =====================================================================

create table product_options (
  id uuid primary key default gen_random_uuid(),
  product_type text not null
    check (product_type in ('photobook','recipebook','letterbook','integratedbook','keyring')),
  kind text not null
    check (kind in ('base','cover','digital','gift_wrap','extra_copy')),
  code text not null,                         -- cover 는 book_specs.cover_type 과 같은 값
  label text not null,
  description text,
  price_delta int not null default 0,         -- base 는 한 권 기본가, 나머지는 추가금(할인은 음수)
  discount_rate numeric check (discount_rate is null or (discount_rate >= 0 and discount_rate < 1)),
  is_default boolean not null default false,
  is_active boolean not null default true,
  sort_order int not null default 0,
  unique (product_type, kind, code)
);

create table cart_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  quantity int not null default 1 check (quantity between 1 and 10),
  cover_option text,                          -- product_options.code (kind = cover). 키링은 null
  add_digital boolean not null default false,
  gift_wrap boolean not null default false,
  gift_message text check (gift_message is null or char_length(gift_message) <= 100),
  is_selected boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, project_id),
  check (gift_wrap or gift_message is null)
);

create index cart_items_user_updated_idx on cart_items (user_id, updated_at desc);
create index cart_items_project_idx on cart_items (project_id);

-- =====================================================================
-- 18. 순환 참조 FK — 양쪽 테이블이 다 생긴 뒤에 겁니다
-- =====================================================================

alter table projects
  add constraint projects_cover_photo_fk
  foreign key (cover_photo_id) references photos(id) on delete set null;

alter table projects
  add constraint projects_order_fk
  foreign key (order_id) references orders(id) on delete set null;

alter table photos
  add constraint photos_recipe_fk
  foreign key (recipe_id) references recipes(id) on delete set null;

alter table photos
  add constraint photos_source_fk
  foreign key (source_id) references sources(id) on delete set null;

alter table sources
  add constraint sources_recipe_fk
  foreign key (recipe_id) references recipes(id) on delete cascade;

alter table family_members
  add constraint family_members_photo_fk
  foreign key (profile_photo_id) references photos(id) on delete set null;

alter table invite_links
  add constraint invite_links_target_member_fk
  foreign key (target_member_id) references project_members(id) on delete set null;


-- =====================================================================
-- 19. 확인 — 78개가 다 생겼는지
-- =====================================================================

-- select count(*) from information_schema.tables
--   where table_schema = 'public' and table_type = 'BASE TABLE';
--   -> 78 이 나와야 합니다 (통합본 76 + 장바구니 2)

-- 영역별 개수
-- select
--   count(*) filter (where table_name in
--     ('users','family_members','photo_people','notification_settings',
--      'storage_settings','notifications')) as "계정공통_6",
--   count(*) filter (where table_name in
--     ('projects','project_status_histories','project_members','invite_links',
--      'project_schedules','edit_logs')) as "프로젝트_6",
--   count(*) as "전체"
-- from information_schema.tables
-- where table_schema = 'public' and table_type = 'BASE TABLE';


-- =====================================================================
-- 메모
--
-- 1. RLS 는 이 파일에 없습니다. 테이블 생성 후 별도로 겁니다
--    (Supabase 에서 모든 테이블에 RLS 를 켜야 anon 키로 안전하게 씁니다)
--
-- 2. 아래 값은 전부 제안값입니다. 회의 후 바꾸세요
--    - proofs: 응답 7일 / 자동확정 10일 / 취소 1시간
--    - point_transactions.expires_at: 적립 후 1년
--    - auto_pay_settings.limit_amount: 50,000원
--    - recipe_books.storage_until: 5년
--    - qr_codes.expire_at: 5년
--
-- 3. deliverables.is_editable 은 상품별로 다르게 갈지
--    하나로 맞출지 아직 안 정했습니다 (기본 false)
-- =====================================================================
