-- 1:1 문의 (노션 Y-07) — 내 기록 · My 파트
-- RE 프로젝트에 적용됨: migration 20261128101404 my_inquiries
--   주문 · 프로젝트 이름을 같이 남긴다 (주문이 지워지거나 시연 데이터라 DB 에 없어도 문의 내용은 읽을 수 있게).
--   RLS 켜짐 · 정책 없음 → 백엔드(service 키)로만 접근한다.
create table if not exists public.inquiries (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.users (id) on delete cascade,
  type           text not null check (type in ('order', 'proof', 'original', 'payment', 'account', 'etc')),
  title          text not null check (char_length(title) between 1 and 40),
  content        text not null check (char_length(content) between 10 and 1000),
  order_id       uuid references public.orders (id) on delete set null,
  order_no       text,
  order_title    text,
  project_id     uuid references public.projects (id) on delete set null,
  project_title  text,
  contact_email  text,
  status         text not null default 'waiting' check (status in ('waiting', 'answered')),
  answer         text,
  answered_by    text,
  answered_at    timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists inquiries_user_created on public.inquiries (user_id, created_at desc);
alter table public.inquiries enable row level security;
