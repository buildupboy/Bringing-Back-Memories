-- 통합 책(/make/book) 페이지에 넣는 사진·영상 QR. 계정당 여러 개, 로그인 없이 재생한다.
alter table public.re_memory_publications drop constraint if exists re_memory_publications_kind_check;
alter table public.re_memory_publications
  add constraint re_memory_publications_kind_check check (kind in ('book', 'memory', 'qr'));
