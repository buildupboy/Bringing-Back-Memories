-- =====================================================================
-- RE  seed.sql — 운영자 콘텐츠 (사용자 데이터 없음)
--   schema.sql 을 실행한 뒤에 SQL Editor 에 붙여넣고 Run
--   여러 번 실행해도 됩니다 (product_options 는 이 파일 값으로 덮어쓰고, 나머지는 이미 있으면 건너뜁니다)
--
--   1. product_options   품목 기본가 · 옵션 추가금 (장바구니 가격 계산)
--   2. showcase_stories  홈 「RE 이야기」 · 「다른 가족의 이야기」
--   3. showcase_books    이야기 속 책 + 미리보기 페이지
--   4. home_prompts      처음 온 사람(A)에게 보여 줄 질문 4개
--   5. season_guides     시기 제안 (설 연휴)
--
--   ⚠ 가격과 이야기는 모두 예시값입니다. 이야기 속 가족 이름도 예시입니다.
--   ⚠ 이미지 · 영상 경로가 / 로 시작하면 프론트 public 폴더 파일입니다 (목업용).
--     Supabase Storage 로 옮기면 'bucket/path' 형태로 바꿉니다.
-- =====================================================================


-- 1. product_options ---------------------------------------------------
insert into product_options (product_type, kind, code, label, description, price_delta, discount_rate, is_default, sort_order)
values
  -- 한 권 기본가
  ('photobook',  'base', 'base', '사진첩 기본가',   '바랜 사진을 복원해 한 권의 앨범으로', 39000, null, true, 0),
  ('recipebook', 'base', 'base', '레시피북 기본가', '가족의 손맛을 기록한 요리책', 29000, null, true, 0),
  ('letterbook', 'base', 'base', '서간집 기본가',   '오래된 손편지를 엮은 편지 모음집', 32000, null, true, 0),
  ('keyring',    'base', 'base', 'NFC 키링 기본가', '휴대폰을 대면 추억이 열리는 키링', 19000, null, true, 0),
  -- 표지 (키링은 없음)
  ('photobook',  'cover', 'hard',  '하드커버',   null,     0, null, true,  1),
  ('photobook',  'cover', 'soft',  '소프트커버', null, -4000, null, false, 2),
  ('photobook',  'cover', 'cloth', '린넨',       null,  6000, null, false, 3),
  ('recipebook', 'cover', 'hard',  '하드커버',   null,     0, null, true,  1),
  ('recipebook', 'cover', 'soft',  '소프트커버', null, -4000, null, false, 2),
  ('recipebook', 'cover', 'cloth', '린넨',       null,  6000, null, false, 3),
  ('letterbook', 'cover', 'hard',  '하드커버',   null,     0, null, true,  1),
  ('letterbook', 'cover', 'soft',  '소프트커버', null, -4000, null, false, 2),
  ('letterbook', 'cover', 'cloth', '린넨',       null,  6000, null, false, 3),
  -- 디지털본 (키링은 없음)
  ('photobook',  'digital', 'digital', '디지털 앨범 함께 받기',   '복원한 사진을 휴대폰으로',       5000, null, false, 10),
  ('recipebook', 'digital', 'digital', '디지털 레시피북 함께 받기', 'QR 영상까지 휴대폰으로',         5000, null, false, 10),
  ('letterbook', 'digital', 'digital', '디지털 서간집 함께 받기',  '편지 원본 스캔까지 휴대폰으로',  5000, null, false, 10),
  -- 선물 포장
  ('photobook',  'gift_wrap', 'gift_wrap', '선물 포장 · 메시지 카드', '가격표 없이 포장해서 보내요', 3000, null, false, 20),
  ('recipebook', 'gift_wrap', 'gift_wrap', '선물 포장 · 메시지 카드', '가격표 없이 포장해서 보내요', 3000, null, false, 20),
  ('letterbook', 'gift_wrap', 'gift_wrap', '선물 포장 · 메시지 카드', '가격표 없이 포장해서 보내요', 3000, null, false, 20),
  ('keyring',    'gift_wrap', 'gift_wrap', '선물 포장 · 메시지 카드', '가격표 없이 포장해서 보내요', 3000, null, false, 20),
  -- 둘째 권부터 할인
  ('photobook',  'extra_copy', 'extra_copy', '둘째 권부터 할인', null, 0, 0.20, false, 30),
  ('recipebook', 'extra_copy', 'extra_copy', '둘째 권부터 할인', null, 0, 0.20, false, 30),
  ('letterbook', 'extra_copy', 'extra_copy', '둘째 권부터 할인', null, 0, 0.20, false, 30),
  ('keyring',    'extra_copy', 'extra_copy', '둘째 권부터 할인', null, 0, 0.20, false, 30)
on conflict (product_type, kind, code) do update
  set label = excluded.label, description = excluded.description, price_delta = excluded.price_delta,
      discount_rate = excluded.discount_rate, is_default = excluded.is_default, sort_order = excluded.sort_order;


-- 2. showcase_stories --------------------------------------------------
insert into showcase_stories
  (slug, product_type, title, family_label, summary, interview_quote, interview_by,
   video_path, thumbnail_path, duration_sec, consent_at, status, display_order, created_at)
values
  ('grandma-recipe', 'recipebook', '할머니의 레시피가 책이 되기까지', '김○○ 님 가족 · 3대',
   '할머니의 갈비찜은 계량이 없었어요. 명절마다 딸들이 영상을 찍고, 할머니가 말로 설명한 걸 RE가 숫자로 바꿨어요.',
   '책을 펼치면 QR로 할머니 목소리가 나와요. 그게 제일 좋아요.', '큰딸 김○○ 님',
   '/media/story-grandma-recipe.mp4', '/media/story-grandma-recipe.jpg', 51, '2026-10-01', 'published', 1, '2026-10-01'),
  ('dad-twenties', 'photobook', '아빠의 20대를 처음 본 날', '이○○ 님 · 사진 86장 복원',
   '장롱 속 앨범 세 권을 앨범째 찍어 올렸어요. 얼룩과 색 바램을 지우고 한 권으로 다시 엮었어요.',
   '아빠가 사진을 한참 넘기다가 그때 얘기를 처음 해주셨어요.', '딸 이○○ 님',
   null, '/media/story-dad-twenties.jpg', 110, '2026-09-01', 'published', 2, '2026-09-01'),
  ('letters-214', 'letterbook', '30년 동안 주고받은 편지 214통', '최○○ 님 부부',
   '연애 시절부터 쓴 손편지를 날짜순으로 모았어요. 원래 필체를 살려 서간집으로 만들었어요.',
   '결혼기념일에 아이들이 선물해 줬어요.', '최○○ 님',
   null, '/media/story-letters-214.jpg', 192, '2026-08-01', 'published', 3, '2026-08-01'),
  ('mom-voice-keyring', 'keyring', '엄마 목소리를 키링에 담은 날', '박○○ 님 가족',
   '엄마가 불러주던 자장가를 녹음해 키링에 담았어요. 휴대폰을 대면 언제든 다시 들을 수 있어요.',
   '출근길에 한 번씩 대 봐요.', '박○○ 님',
   null, '/media/story-mom-voice-keyring.jpg', 74, '2026-07-01', 'published', 4, '2026-07-01')
on conflict (slug) do nothing;


-- 3. showcase_books + showcase_book_pages ------------------------------
insert into showcase_books (story_id, product_type, title, spec_chips, page_count, item_count, material_counts)
select s.id, 'recipebook', '3대 레시피북',
       '["정사각형 210×210","하드커버","무광 속지","QR 영상 12개"]', 48, 12,
       '[{"label":"요리 영상","value":"31"},{"label":"손글씨 메모","value":"8"},{"label":"음성 인터뷰","value":"2시간"}]'
from showcase_stories s
where s.slug = 'grandma-recipe'
  and not exists (select 1 from showcase_books b where b.story_id = s.id);

insert into showcase_books (story_id, product_type, title, spec_chips, page_count, item_count, material_counts)
select s.id, 'photobook', '아빠의 1985',
       '["가로형 A4","하드커버","복원 86장"]', 40, 86,
       '[{"label":"복원 사진","value":"86"},{"label":"음성 메모","value":"6"},{"label":"QR 영상","value":"3"}]'
from showcase_stories s
where s.slug = 'dad-twenties'
  and not exists (select 1 from showcase_books b where b.story_id = s.id);

insert into showcase_book_pages (showcase_book_id, page_label, image_path, sort_order)
select b.id, p.page_label, p.image_path, p.sort_order
from showcase_books b
join showcase_stories s on s.id = b.story_id
join (values
  ('grandma-recipe', '12–13', '/media/reco-recipe-notes.jpg', 1),
  ('grandma-recipe', '20–21', '/media/story-grandma-recipe.jpg', 2),
  ('dad-twenties',   '8–9',   '/media/story-dad-twenties.jpg', 1)
) as p(slug, page_label, image_path, sort_order) on p.slug = s.slug
where not exists (select 1 from showcase_book_pages x where x.showcase_book_id = b.id);


-- 4. home_prompts ------------------------------------------------------
--   steps: [{ "title", "desc" }]
insert into home_prompts (product_type, chip_label, question, answer_hint, steps, display_order)
select v.product_type, v.chip_label, v.question, v.answer_hint, v.steps::jsonb, v.display_order
from (values
  ('photobook', '부모님 결혼식 사진', '부모님 결혼식 사진', '사진첩으로 복원해 남겨요',
   '[{"title":"사진 찍어 올리기","desc":"앨범 페이지째"},{"title":"RE가 복원·정리","desc":"얼룩, 찢김, 색 바램"},{"title":"사진첩으로","desc":"날짜에 맞춰 배송"}]', 1),
  ('recipebook', '레시피 노트', '엄마가 적어둔 레시피 노트', '손글씨 그대로 레시피북에',
   '[{"title":"노트 사진 찍기","desc":"앞뒤 페이지 모두"},{"title":"RE가 정리","desc":"재료 · 계량 · 순서"},{"title":"레시피북으로","desc":"원본 필체도 함께"}]', 2),
  ('letterbook', '손편지', '주고받은 손편지', '한 권의 서간집으로',
   '[{"title":"편지 찍어 올리기","desc":"봉투와 날짜까지"},{"title":"RE가 복원·정리","desc":"번진 글씨, 날짜순 정리"},{"title":"서간집으로","desc":"원래 필체 그대로"}]', 3),
  ('keyring', '목소리 녹음', '부모님 목소리 녹음', '대면 재생되는 NFC 키링으로',
   '[{"title":"녹음 올리기","desc":"음성 파일 또는 영상"},{"title":"RE가 다듬기","desc":"잡음 줄이기 · 구간 고르기"},{"title":"키링으로","desc":"휴대폰을 대면 재생"}]', 4)
) as v(product_type, chip_label, question, answer_hint, steps, display_order)
where not exists (select 1 from home_prompts h where h.question = v.question);


-- 5. season_guides -----------------------------------------------------
--   checklist: [{ "id", "title", "desc" }]   questions: ["..."]
insert into season_guides (season_label, title, target_date, starts_on, ends_on, product_type, checklist, questions)
select '설 연휴', '모이는 날, 엄마 레시피 영상 찍기', '2027-02-06', '2026-11-01', '2027-02-09', 'recipebook',
       '[{"id":"c1","title":"휴대폰은 가로로","desc":"세워두면 손이 자유로워요"},{"id":"c2","title":"손과 냄비가 함께 보이게","desc":"위에서 비스듬히"},{"id":"c3","title":"“몇 숟갈?” 말로 물어보기","desc":"계량은 나중에 RE가 숫자로"},{"id":"c4","title":"끝나고 한 줄 인터뷰","desc":"“이 요리 언제 처음 했어?”"}]',
       '["이 요리 누구한테 배웠어?","제일 맛있게 된 날은?","비법 한 가지만"]'
where not exists (select 1 from season_guides g where g.title = '모이는 날, 엄마 레시피 영상 찍기');
