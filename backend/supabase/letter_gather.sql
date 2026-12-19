-- Family letter collection inbox. Apply once in the Supabase SQL Editor.
-- Access goes through the authenticated RE API and the server service-role client.
create table if not exists public.re_letter_gather_invites (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  book_id uuid not null,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  book_title text not null default '우리 가족의 편지들',
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists re_letter_gather_invites_owner_created_idx
  on public.re_letter_gather_invites (owner_id, book_id, created_at desc);

create table if not exists public.re_letter_gather_submissions (
  id uuid primary key default gen_random_uuid(),
  invite_id uuid not null references public.re_letter_gather_invites(id) on delete cascade,
  sender_name text not null check (char_length(sender_name) between 1 and 60),
  title text not null check (char_length(title) between 1 and 120),
  author text not null default '',
  letter_date date,
  body text not null default '' check (char_length(body) <= 12000),
  image_ref jsonb,
  created_at timestamptz not null default now(),
  check (char_length(body) > 0 or image_ref is not null)
);

create index if not exists re_letter_gather_submissions_invite_created_idx
  on public.re_letter_gather_submissions (invite_id, created_at desc);

alter table public.re_letter_gather_invites enable row level security;
alter table public.re_letter_gather_submissions enable row level security;
revoke all on public.re_letter_gather_invites from anon, authenticated;
revoke all on public.re_letter_gather_submissions from anon, authenticated;
grant select, insert, update, delete on public.re_letter_gather_invites to service_role;
grant select, insert, update, delete on public.re_letter_gather_submissions to service_role;
