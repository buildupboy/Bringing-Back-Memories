-- 배송지 관리 (MY · 결제 화면) — 노션 DB 통합본 33 shipping_addresses
-- RE 프로젝트에 적용됨: migration 20261124152000 my_shipping_addresses
--   주문은 이 테이블을 FK 로 가리키지 않고 결제할 때 받는 분 · 주소를 복사(스냅샷)해 둔다.
--   RLS 켜짐 · 정책 없음 → 프론트에서 직접 읽지 않고 백엔드(service 키)로만 접근한다.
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
