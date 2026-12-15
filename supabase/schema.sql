-- ============================================================
-- Roommate Receipts — database setup
-- Run this once in your Supabase project:
--   Dashboard → SQL Editor → New query → paste this whole file → Run.
-- It is safe to run again (it won't delete your data).
-- ============================================================

-- ---------- Tables ----------

-- One household per account. owner_id is filled in automatically
-- with the logged-in user's id.
create table if not exists public.households (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null unique default auth.uid()
               references auth.users (id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 80),
  created_at timestamptz not null default now()
);

-- Roommates are never hard-deleted: "removing" one sets is_active = false,
-- so their bills and purchases stay in the history.
create table if not exists public.roommates (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name         text not null check (char_length(btrim(name)) between 1 and 60),
  is_active    boolean not null default true,
  removed_at   timestamptz,
  created_at   timestamptz not null default now(),
  -- Lets bills/purchases check that a roommate is in the SAME household.
  unique (id, household_id)
);

create table if not exists public.bills (
  id                      uuid primary key default gen_random_uuid(),
  household_id            uuid not null references public.households (id) on delete cascade,
  name                    text not null check (char_length(btrim(name)) between 1 and 80),
  amount_cents            integer not null check (amount_cents > 0 and amount_cents <= 100000000),
  due_date                date not null,
  responsible_roommate_id uuid,
  is_paid                 boolean not null default false,
  paid_at                 timestamptz,
  is_recurring            boolean not null default false,
  -- true once next month's copy of a recurring bill has been created
  rolled_over             boolean not null default false,
  created_at              timestamptz not null default now(),
  foreign key (responsible_roommate_id, household_id)
    references public.roommates (id, household_id)
);

create table if not exists public.purchases (
  id                  uuid primary key default gen_random_uuid(),
  household_id        uuid not null references public.households (id) on delete cascade,
  item_name           text not null check (char_length(btrim(item_name)) between 1 and 80),
  cost_cents          integer not null check (cost_cents > 0 and cost_cents <= 100000000),
  purchase_date       date not null,
  paid_by_roommate_id uuid not null,
  created_at          timestamptz not null default now(),
  foreign key (paid_by_roommate_id, household_id)
    references public.roommates (id, household_id)
);

create index if not exists roommates_household_idx on public.roommates (household_id);
create index if not exists bills_household_due_idx on public.bills (household_id, due_date);
create index if not exists purchases_household_date_idx on public.purchases (household_id, purchase_date desc);

-- ---------- Security (Row Level Security) ----------
-- Every row belongs to a household, and only the account that owns that
-- household can see or change it. Logged-out visitors can't read anything.

-- Helper: does the logged-in user own this household?
create or replace function public.owns_household(hid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.households
    where id = hid and owner_id = (select auth.uid())
  );
$$;

revoke all on function public.owns_household(uuid) from public, anon;
grant execute on function public.owns_household(uuid) to authenticated;

alter table public.households enable row level security;
alter table public.roommates  enable row level security;
alter table public.bills      enable row level security;
alter table public.purchases  enable row level security;

revoke all on public.households, public.roommates, public.bills, public.purchases from anon;
grant select, insert, update, delete
  on public.households, public.roommates, public.bills, public.purchases
  to authenticated;

-- households: only your own
drop policy if exists "Owner can view household"   on public.households;
drop policy if exists "Owner can create household" on public.households;
drop policy if exists "Owner can update household" on public.households;
drop policy if exists "Owner can delete household" on public.households;

create policy "Owner can view household" on public.households
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Owner can create household" on public.households
  for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "Owner can update household" on public.households
  for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "Owner can delete household" on public.households
  for delete to authenticated using ((select auth.uid()) = owner_id);

-- roommates, bills, purchases: only rows in your household
drop policy if exists "Household owner manages roommates" on public.roommates;
create policy "Household owner manages roommates" on public.roommates
  for all to authenticated
  using (public.owns_household(household_id))
  with check (public.owns_household(household_id));

drop policy if exists "Household owner manages bills" on public.bills;
create policy "Household owner manages bills" on public.bills
  for all to authenticated
  using (public.owns_household(household_id))
  with check (public.owns_household(household_id));

drop policy if exists "Household owner manages purchases" on public.purchases;
create policy "Household owner manages purchases" on public.purchases
  for all to authenticated
  using (public.owns_household(household_id))
  with check (public.owns_household(household_id));

-- ============================================================
-- NEXT STEPS: also run, in order,
--   supabase/migrations/002_bill_shares.sql  (per-roommate bill shares)
--   supabase/migrations/003_inventory.sql    (household inventory)
-- ============================================================
