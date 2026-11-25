-- Server-only journal. Pending operations never expire automatically.
create table public.re_memory_file_operations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('upload', 'backup', 'publication')),
  file_ids text[] not null,
  status text not null default 'pending' check (status in ('pending', 'succeeded', 'failed')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  check ((status = 'pending' and finished_at is null) or (status <> 'pending' and finished_at is not null)),
  check (finished_at is null or finished_at >= started_at)
);
create index re_memory_file_operations_owner_idx on public.re_memory_file_operations(owner_id);
alter table public.re_memory_file_operations enable row level security;
revoke all on public.re_memory_file_operations from public, anon, authenticated;
grant select, insert, update on public.re_memory_file_operations to service_role;
