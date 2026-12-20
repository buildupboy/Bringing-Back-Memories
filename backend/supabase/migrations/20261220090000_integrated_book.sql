-- Add the new mixed-content book product without changing legacy products.
alter table public.projects drop constraint if exists projects_product_type_check;
alter table public.projects add constraint projects_product_type_check
  check (product_type in ('photobook','recipebook','letterbook','integratedbook','keyring'));

alter table public.order_items drop constraint if exists order_items_product_type_check;
alter table public.order_items add constraint order_items_product_type_check
  check (product_type in ('photobook','recipebook','letterbook','integratedbook','keyring'));

alter table public.product_options drop constraint if exists product_options_product_type_check;
alter table public.product_options add constraint product_options_product_type_check
  check (product_type in ('photobook','recipebook','letterbook','integratedbook','keyring'));

create table if not exists public.integrated_books (
  project_id uuid primary key references public.projects(id) on delete cascade,
  composition_path text not null,
  page_count int not null check (page_count >= 20 and page_count <= 500),
  updated_at timestamptz not null default now()
);
alter table public.integrated_books enable row level security;
drop policy if exists integrated_books_owner_access on public.integrated_books;
create policy integrated_books_owner_access on public.integrated_books
  using (exists (select 1 from public.projects p where p.id = project_id and p.user_id = auth.uid()))
  with check (exists (select 1 from public.projects p where p.id = project_id and p.user_id = auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('integrated-book-files', 'integrated-book-files', false, 33554432, array['application/json'])
on conflict (id) do nothing;

insert into public.product_options (product_type, kind, code, label, description, price_delta, discount_rate, is_default, is_active, sort_order)
values
  ('integratedbook','base','base','통합 책 기본 제작비','20쪽 포함',34900,null,true,true,0),
  ('integratedbook','cover','hard','하드커버',null,0,null,true,true,0),
  ('integratedbook','cover','soft','소프트커버',null,-4000,null,false,true,1),
  ('integratedbook','cover','cloth','린넨',null,6000,null,false,true,2),
  ('integratedbook','gift_wrap','gift_wrap','선물 포장',null,3000,null,false,true,0),
  ('integratedbook','extra_copy','extra_copy','추가 권 할인',null,0,0.2,false,true,0)
on conflict (product_type, kind, code) do update set
  label = excluded.label, description = excluded.description, price_delta = excluded.price_delta,
  discount_rate = excluded.discount_rate, is_default = excluded.is_default, is_active = true, sort_order = excluded.sort_order;
