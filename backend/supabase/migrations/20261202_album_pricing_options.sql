-- 사진첩 요금표: 기본가 34,900원 + 쪽수·용지·AI 복원·QR 추가 요금을 product_options 에 둔다.
--   기본가에는 내지 20페이지 · AI 복원 5장 · 목소리 QR 5건이 포함된다. (included_qty = 포함 수량, price_delta = 초과분 한 개당 요금)
-- 사진첩(photobook) 행만 추가·수정한다. 다른 상품은 건드리지 않는다.

-- 1) 새 종류(kind) 허용 + 포함 수량 컬럼
alter table public.product_options drop constraint if exists product_options_kind_check;
alter table public.product_options add constraint product_options_kind_check
  check (kind = any (array['base','cover','digital','gift_wrap','extra_copy','page','paper','restore','voice_qr','video_qr']));
alter table public.product_options add column if not exists included_qty integer not null default 0;

-- 2) 사진첩 기본가 39,000 → 34,900
update public.product_options set price_delta = 34900
 where product_type = 'photobook' and kind = 'base' and code = 'base';

-- 3) 사진첩 추가 요금 (다시 실행해도 같은 결과)
insert into public.product_options (product_type, kind, code, label, description, price_delta, included_qty, is_default, sort_order) values
  ('photobook', 'page',     'extra_page',     '추가 페이지', '기본 20페이지 포함, 이후 페이지당', 800,  20, false, 10),
  ('photobook', 'paper',    'matte',          '무광',        null,                                 0,    0,  true,  20),
  ('photobook', 'paper',    'gloss',          '반광',        null,                                 0,    0,  false, 21),
  ('photobook', 'paper',    'cream',          '텍스처',      null,                                 4000, 0,  false, 22),
  ('photobook', 'restore',  'extra_restore',  'AI 복원',     '5장 포함, 이후 장당',                2000, 5,  false, 30),
  ('photobook', 'voice_qr', 'extra_voice_qr', '목소리 QR',   '5건 포함, 이후 건당',                500,  5,  false, 40),
  ('photobook', 'video_qr', 'extra_video_qr', '동영상 QR',   '건당',                               1500, 0,  false, 41)
on conflict (product_type, kind, code) do update
  set label = excluded.label, description = excluded.description, price_delta = excluded.price_delta,
      included_qty = excluded.included_qty, is_default = excluded.is_default, sort_order = excluded.sort_order, is_active = true;
