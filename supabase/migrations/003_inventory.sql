-- ============================================================
-- Roommate Receipts - migration 003: household inventory
--
-- Lets you optionally track how much of a household item is left
-- (toilet paper rolls, dish soap bottles, laundry pods, ...).
--
-- SAFE FOR YOUR EXISTING DATA:
--   * It only ADDS a table, two optional columns on purchases, and
--     helper functions.
--   * It never drops a table and never deletes or changes a row.
--   * Existing purchases stay exactly as they are (not tracked).
--   * Safe to run more than once.
--
-- Run it in Supabase: SQL Editor -> New query -> paste this whole file -> Run.
-- ============================================================

-- ---------- 1. Tracked items ----------

create table if not exists public.inventory_items (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  name          text not null check (char_length(btrim(name)) between 1 and 60),
  unit          text not null check (char_length(btrim(unit)) between 1 and 20),
  quantity      integer not null default 0 check (quantity between 0 and 100000),
  -- "Running low" when quantity is at or below this number.
  low_threshold integer not null default 0 check (low_threshold between 0 and 100000),
  -- How many there were after the last restock (used for the progress bar).
  full_quantity integer not null default 0 check (full_quantity between 0 and 100000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, household_id)
);

-- One item per name in each household ("Toilet paper" and "toilet paper" are the same).
create unique index if not exists inventory_items_household_name_idx
  on public.inventory_items (household_id, lower(btrim(name)));

alter table public.inventory_items enable row level security;
revoke all on public.inventory_items from anon;
grant select, insert, update, delete on public.inventory_items to authenticated;

drop policy if exists "Household owner manages inventory" on public.inventory_items;
create policy "Household owner manages inventory" on public.inventory_items
  for all to authenticated
  using (public.owns_household(household_id))
  with check (public.owns_household(household_id));

-- ---------- 2. Optional link from a purchase to an item ----------
-- A purchase is still the ONLY place money is recorded. These columns just
-- say "this purchase added N units of that item".

alter table public.purchases add column if not exists inventory_item_id uuid;
alter table public.purchases add column if not exists quantity integer;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'purchases_quantity_check') then
    alter table public.purchases
      add constraint purchases_quantity_check
      check (quantity is null or quantity between 1 and 100000);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'purchases_inventory_needs_quantity') then
    alter table public.purchases
      add constraint purchases_inventory_needs_quantity
      check (inventory_item_id is null or quantity is not null);
  end if;
  -- The item must be in the SAME household. Deleting an item keeps the
  -- purchase (and its cost); it just stops being linked.
  if not exists (select 1 from pg_constraint where conname = 'purchases_inventory_item_fkey') then
    alter table public.purchases
      add constraint purchases_inventory_item_fkey
      foreign key (inventory_item_id, household_id)
      references public.inventory_items (id, household_id)
      on delete set null (inventory_item_id);
  end if;
end $$;

create index if not exists purchases_inventory_item_idx on public.purchases (inventory_item_id);

-- ---------- 3. Helper functions the app calls ----------
-- All run as the logged-in user (security invoker), so Row Level Security
-- still applies: nobody can touch another household's data through them.

-- Add or edit a purchase, and (optionally) the inventory it restocks,
-- in one step. Editing undoes the old purchase's restock before applying
-- the new one, so counts never get added twice.
create or replace function public.save_purchase(
  p_purchase_id   uuid,
  p_item_name     text,
  p_cost_cents    integer,
  p_purchase_date date,
  p_paid_by       uuid,
  p_track         boolean,
  p_item_id       uuid,     -- existing item, or null to use/create one named p_item_name
  p_unit          text,     -- only for a new item
  p_low_threshold integer,  -- only for a new item
  p_quantity      integer
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_household uuid;
  v_purchase  uuid;
  v_old_item  uuid;
  v_old_qty   integer;
  v_item      uuid;
begin
  select id into v_household from public.households where owner_id = (select auth.uid());
  if v_household is null then
    raise exception 'Create a household first.';
  end if;

  if p_track then
    if p_quantity is null or p_quantity < 1 or p_quantity > 100000 then
      raise exception 'Enter how many you bought (at least 1).';
    end if;

    if p_item_id is not null then
      select id into v_item from public.inventory_items
       where id = p_item_id and household_id = v_household;
      if v_item is null then
        raise exception 'That inventory item was not found.';
      end if;
    else
      -- Reuse an item with the same name instead of making a duplicate.
      select id into v_item from public.inventory_items
       where household_id = v_household and lower(btrim(name)) = lower(btrim(p_item_name));
      if v_item is null then
        if p_unit is null or char_length(btrim(p_unit)) = 0 then
          raise exception 'Enter a unit, like rolls or bottles.';
        end if;
        if p_low_threshold is null or p_low_threshold < 0 then
          raise exception 'Enter a low-stock number (0 or more).';
        end if;
        insert into public.inventory_items (household_id, name, unit, low_threshold)
        values (v_household, btrim(p_item_name), btrim(p_unit), p_low_threshold)
        returning id into v_item;
      end if;
    end if;
  end if;

  if p_purchase_id is null then
    insert into public.purchases
      (household_id, item_name, cost_cents, purchase_date, paid_by_roommate_id, inventory_item_id, quantity)
    values
      (v_household, p_item_name, p_cost_cents, p_purchase_date, p_paid_by,
       v_item, case when p_track then p_quantity end)
    returning id into v_purchase;
  else
    select id, inventory_item_id, quantity into v_purchase, v_old_item, v_old_qty
      from public.purchases
     where id = p_purchase_id and household_id = v_household
       for update;
    if v_purchase is null then
      raise exception 'That purchase was not found.';
    end if;

    -- Undo what this purchase added before (never below zero).
    if v_old_item is not null then
      update public.inventory_items
         set quantity = greatest(0, quantity - v_old_qty), updated_at = now()
       where id = v_old_item;
    end if;

    update public.purchases
       set item_name = p_item_name,
           cost_cents = p_cost_cents,
           purchase_date = p_purchase_date,
           paid_by_roommate_id = p_paid_by,
           inventory_item_id = v_item,
           quantity = case when p_track then p_quantity end
     where id = v_purchase;
  end if;

  -- Restock: add what was bought.
  if v_item is not null then
    update public.inventory_items
       set quantity = least(100000, quantity + p_quantity),
           full_quantity = least(100000, quantity + p_quantity),
           updated_at = now()
     where id = v_item;
  end if;

  return v_purchase;
end;
$$;

-- Delete a purchase and take back the units it added to inventory.
create or replace function public.delete_purchase(p_purchase_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_item uuid;
  v_qty  integer;
begin
  delete from public.purchases
   where id = p_purchase_id
  returning inventory_item_id, quantity into v_item, v_qty;

  if not found then
    raise exception 'That purchase was not found.';
  end if;

  if v_item is not null then
    update public.inventory_items
       set quantity = greatest(0, quantity - v_qty), updated_at = now()
     where id = v_item;
  end if;
end;
$$;

-- "Used one" (-1) or a count correction (+1). No money involved.
create or replace function public.adjust_inventory(p_item_id uuid, p_change integer)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_qty integer;
begin
  update public.inventory_items
     set quantity = least(100000, greatest(0, quantity + p_change)),
         full_quantity = greatest(full_quantity, least(100000, greatest(0, quantity + p_change))),
         updated_at = now()
   where id = p_item_id
  returning quantity into v_qty;

  if v_qty is null then
    raise exception 'That inventory item was not found.';
  end if;
  return v_qty;
end;
$$;

revoke all on function public.save_purchase(uuid, text, integer, date, uuid, boolean, uuid, text, integer, integer) from public, anon;
revoke all on function public.delete_purchase(uuid) from public, anon;
revoke all on function public.adjust_inventory(uuid, integer) from public, anon;

grant execute on function public.save_purchase(uuid, text, integer, date, uuid, boolean, uuid, text, integer, integer) to authenticated;
grant execute on function public.delete_purchase(uuid) to authenticated;
grant execute on function public.adjust_inventory(uuid, integer) to authenticated;

-- Tell the Supabase API about the new table and functions right away.
notify pgrst, 'reload schema';
