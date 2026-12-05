-- Motorbike Shop Income Book — tables, indexes and Row Level Security.
-- Run once in Supabase → SQL Editor (or `supabase db push`).

-- ---------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------
create table public.shops (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null unique references auth.users (id) on delete cascade,
  name        text not null,
  currency    text not null default 'KHR' check (currency in ('KHR', 'USD')),
  created_at  timestamptz default now()
);

create table public.entries (
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null references public.shops (id) on delete cascade,
  work_date   date not null,
  kind        text not null check (kind in ('repair', 'sale')),
  name        text not null check (char_length(name) <= 80),
  qty         numeric not null default 1 check (qty > 0),
  price       numeric not null check (price >= 0),
  cost        numeric not null default 0 check (cost >= 0),
  note        text check (char_length(note) <= 80),
  created_at  timestamptz default now(),
  updated_at  timestamptz default now()
);

create index entries_shop_date_idx on public.entries (shop_id, work_date);

-- Keep updated_at correct no matter what the client sends.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger entries_set_updated_at
  before update on public.entries
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------
-- Row Level Security: each Google account sees only its own shop.
-- ---------------------------------------------------------------
alter table public.shops   enable row level security;
alter table public.entries enable row level security;

-- Logged-out visitors get nothing at all.
revoke all on public.shops, public.entries from anon;
grant select, insert, update, delete on public.shops, public.entries to authenticated;

-- shops ----------------------------------------------------------
create policy "shops: owner can select"
  on public.shops for select to authenticated
  using (owner_id = (select auth.uid()));

create policy "shops: owner can insert"
  on public.shops for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy "shops: owner can update"
  on public.shops for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "shops: owner can delete"
  on public.shops for delete to authenticated
  using (owner_id = (select auth.uid()));

-- entries --------------------------------------------------------
-- An entry is visible/changeable only if its shop belongs to the user.
create policy "entries: owner can select"
  on public.entries for select to authenticated
  using (exists (select 1 from public.shops s
                 where s.id = entries.shop_id and s.owner_id = (select auth.uid())));

create policy "entries: owner can insert"
  on public.entries for insert to authenticated
  with check (exists (select 1 from public.shops s
                      where s.id = entries.shop_id and s.owner_id = (select auth.uid())));

create policy "entries: owner can update"
  on public.entries for update to authenticated
  using (exists (select 1 from public.shops s
                 where s.id = entries.shop_id and s.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.shops s
                      where s.id = entries.shop_id and s.owner_id = (select auth.uid())));

create policy "entries: owner can delete"
  on public.entries for delete to authenticated
  using (exists (select 1 from public.shops s
                 where s.id = entries.shop_id and s.owner_id = (select auth.uid())));

-- ---------------------------------------------------------------
-- Realtime: a second phone logged into the same account sees new jobs live.
-- (Realtime respects the RLS policies above.)
-- ---------------------------------------------------------------
alter publication supabase_realtime add table public.entries;
