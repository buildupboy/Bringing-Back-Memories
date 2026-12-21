-- Reuse the family invitation inbox for keyring content and media submissions.
alter table public.re_letter_gather_invites
  add column if not exists collection_type text not null default 'letter'
  check (collection_type in ('letter','keyring'));

alter table public.re_letter_gather_submissions
  add column if not exists content_type text not null default 'letter'
  check (content_type in ('letter','photo','video','audio'));

