-- 사진첩 화면의 앨범 크기(정사각·세로·가로)와 표지 스타일 8종을 저장할 수 있게 허용 값을 넓힌다.
-- 기존 값(square_210/a5/b5, classic/modern/vintage)은 그대로 둔다. (사진첩 전용 변경, book_specs 는 비어 있어 데이터 영향 없음)
alter table public.book_specs drop constraint if exists book_specs_size_check;
alter table public.book_specs add constraint book_specs_size_check
  check (size = any (array['square_210','a5','b5','portrait','landscape']));

alter table public.book_specs drop constraint if exists book_specs_cover_style_check;
alter table public.book_specs add constraint book_specs_cover_style_check
  check (cover_style = any (array['classic','modern','vintage','minimal','fullphoto','polaroid','linen','arch']));

-- 표지 글상자·글씨체·사진 크기/위치 등 세부 설정(화면에서 만든 JSON)을 그대로 보관한다.
alter table public.book_specs add column if not exists cover_options jsonb;
