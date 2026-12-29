-- Run this in the Supabase SQL Editor
create table if not exists public.finance_vaults (
  user_id uuid primary key references auth.users (id) on delete cascade,
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  data jsonb not null default '{}'::jsonb
);

alter table public.finance_vaults enable row level security;

revoke all on table public.finance_vaults from anon, authenticated;
grant select, insert, update, delete on table public.finance_vaults to authenticated;

drop policy if exists "Users manage own finance vault" on public.finance_vaults;
create policy "Users manage own finance vault"
  on public.finance_vaults
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
