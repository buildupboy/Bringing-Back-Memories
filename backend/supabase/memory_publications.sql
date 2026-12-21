-- Dedicated server-only index. Publication content lives in the private
-- re-memory-backups bucket; service-role access is limited by the API.
create table public.re_memory_publications (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('book', 'memory', 'qr')),
  token text not null unique check (token ~ '^[A-Za-z0-9_-]{43}$'),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index re_memory_publications_owner_memory_idx
  on public.re_memory_publications (owner_id) where kind = 'memory';
create index re_memory_publications_owner_idx on public.re_memory_publications (owner_id);
alter table public.re_memory_publications enable row level security;
revoke all on public.re_memory_publications from public, anon, authenticated;
grant all on public.re_memory_publications to service_role;
