-- Run this SQL once in Supabase: SQL Editor -> New query.

create table if not public.app_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.app_data enable row level security;

create policy "Users can read their own app data"
  on public.app_data for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own app data"
  on public.app_data for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own app data"
  on public.app_data for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Optional: add this table to Realtime in Supabase -> Database -> Replication.
