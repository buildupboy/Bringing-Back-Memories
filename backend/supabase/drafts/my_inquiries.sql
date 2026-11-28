-- ⚠ 설계안 — 아직 DB 에 만들지 않았어요. 팀 확인 후 migrations/ 로 옮겨 적용한다.
-- 1:1 문의 (노션 Y-07) — 지금 백엔드는 repositories/inquiry.repository.js(시연 저장소)에 둔다.
--   주문 · 프로젝트는 문의 당시 이름을 같이 남긴다 (주문이 지워져도 문의 내용은 읽을 수 있게).
create table if not exists public.inquiries (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.users (id) on delete cascade,
  type           text not null check (type in ('order', 'proof', 'original', 'payment', 'account', 'etc')),
  title          text not null check (char_length(title) between 1 and 40),
  content        text not null check (char_length(content) between 10 and 1000),
  order_id       uuid references public.orders (id) on delete set null,
  order_no       text,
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
alter table public.inquiries enable row level security; -- 정책 없음: 백엔드(service 키)로만 접근
