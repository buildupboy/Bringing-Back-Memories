-- 사진첩 AI 복원: 사진별 복원 횟수 제한 · 전문가 복원 신청 · 요금표
--   ⚠ 아직 어디에도 적용하지 않았다. 아래 요금(전문가 복원 · 재생성)은 임시값이니 확정 후 적용할 것.
--   복원 횟수: 사진 1장당 기본 3회(최초 1회 + 재생성 2회)는 무료, 그 이상은 추가 구매(restore_extra_attempts)가 있어야 한다.

alter table public.photos add column if not exists restore_attempts integer not null default 0;
alter table public.photos add column if not exists restore_extra_attempts integer not null default 0;
alter table public.photos add column if not exists expert_restore boolean not null default false;

alter table public.product_options drop constraint if exists product_options_kind_check;
alter table public.product_options add constraint product_options_kind_check
  check (kind = any (array['base','cover','digital','gift_wrap','extra_copy','page','paper','restore','voice_qr','video_qr','expert_restore','restore_retry']));

insert into public.product_options (product_type, kind, code, label, description, price_delta, included_qty, is_default, sort_order) values
  ('photobook', 'expert_restore', 'expert_restore', '전문가 복원',      '사진당',               5000, 0, false, 31),
  ('photobook', 'restore_retry',  'restore_retry',  'AI 복원 재생성',   '무료 횟수 초과 시 1회당', 1000, 0, false, 32)
on conflict (product_type, kind, code) do update
  set label = excluded.label, description = excluded.description, price_delta = excluded.price_delta,
      included_qty = excluded.included_qty, sort_order = excluded.sort_order, is_active = true;
