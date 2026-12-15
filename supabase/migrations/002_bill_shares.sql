-- ============================================================
-- Roommate Receipts — migration 002: split bills between roommates
--
-- Adds per-roommate shares to monthly bills, each with its own paid status.
--
-- SAFE FOR YOUR EXISTING DATA:
--   * It only ADDS a column, a table, and helper functions.
--   * It never drops a table and never deletes a row.
--   * Every existing bill becomes "split equally between current roommates"
--     (which is how the app already showed it). If a bill was marked paid,
--     every share starts as paid; otherwise every share starts as unpaid.
--   * Safe to run more than once.
--
-- Run it in Supabase: SQL Editor → New query → paste this whole file → Run.
-- ============================================================

-- ---------- 1. Payment type on bills ----------

alter table public.bills
  add column if not exists split_type text not null default 'equal';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'bills_split_type_check') then
    alter table public.bills
      add constraint bills_split_type_check
      check (split_type in ('equal', 'custom', 'individual'));
  end if;
  -- Lets shares check that their bill is in the SAME household.
  if not exists (select 1 from pg_constraint where conname = 'bills_id_household_key') then
    alter table public.bills
      add constraint bills_id_household_key unique (id, household_id);
  end if;
end $$;

-- ---------- 2. One row per roommate per bill ----------

create table if not exists public.bill_shares (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  bill_id      uuid not null,
  roommate_id  uuid not null,
  amount_cents integer not null check (amount_cents >= 0 and amount_cents <= 100000000),
  is_paid      boolean not null default false,
  paid_at      timestamptz,
  created_at   timestamptz not null default now(),
  unique (bill_id, roommate_id),
  -- Deleting a bill deletes its shares. The bill and roommate must both
  -- belong to the same household as the share.
  foreign key (bill_id, household_id)
    references public.bills (id, household_id) on delete cascade,
  foreign key (roommate_id, household_id)
    references public.roommates (id, household_id)
);

create index if not exists bill_shares_household_idx on public.bill_shares (household_id);
create index if not exists bill_shares_bill_idx on public.bill_shares (bill_id);
create index if not exists bill_shares_roommate_idx on public.bill_shares (roommate_id);

-- Same security as the other tables: only the household's owner.
alter table public.bill_shares enable row level security;
revoke all on public.bill_shares from anon;
grant select, insert, update, delete on public.bill_shares to authenticated;

drop policy if exists "Household owner manages bill shares" on public.bill_shares;
create policy "Household owner manages bill shares" on public.bill_shares
  for all to authenticated
  using (public.owns_household(household_id))
  with check (public.owns_household(household_id));

-- ---------- 3. Give existing bills their shares ----------
-- Only touches bills that don't have any shares yet. Splits each one equally
-- between the household's current roommates (extra cents go to whoever
-- joined first, the same way the app splits).

with targets as (
  select b.id as bill_id, b.household_id, b.amount_cents, b.is_paid, b.paid_at
  from public.bills b
  where not exists (select 1 from public.bill_shares s where s.bill_id = b.id)
),
people as (
  select t.*,
         r.id as roommate_id,
         row_number() over (partition by t.bill_id order by r.created_at, r.id) as rn,
         count(*)     over (partition by t.bill_id) as n
  from targets t
  join public.roommates r on r.household_id = t.household_id and r.is_active
)
insert into public.bill_shares (household_id, bill_id, roommate_id, amount_cents, is_paid, paid_at)
select household_id,
       bill_id,
       roommate_id,
       (amount_cents / n + case when rn <= amount_cents % n then 1 else 0 end)::integer,
       is_paid,
       case when is_paid then coalesce(paid_at, now()) end
from people;

-- ---------- 4. Helper functions the app calls ----------
-- All run as the logged-in user (security invoker), so Row Level Security
-- still applies: nobody can touch another household's bills through them.

-- Recalculate a bill's overall paid flag from its shares.
create or replace function public.refresh_bill_status(p_bill_id uuid)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_total  integer;
  v_unpaid integer;
  v_paid   boolean;
begin
  select count(*), count(*) filter (where not is_paid)
    into v_total, v_unpaid
    from public.bill_shares
   where bill_id = p_bill_id;

  if v_total = 0 then
    return (select is_paid from public.bills where id = p_bill_id);
  end if;

  v_paid := v_unpaid = 0;
  update public.bills
     set is_paid = v_paid,
         paid_at = case when v_paid then coalesce(paid_at, now()) end
   where id = p_bill_id;
  return v_paid;
end;
$$;

-- When a recurring bill becomes fully paid, create next month's copy
-- (once) with every share unpaid.
create or replace function public.roll_over_bill(p_bill_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  b         public.bills%rowtype;
  v_new     uuid;
  v_active  integer;
begin
  select * into b from public.bills where id = p_bill_id for update;
  if not found or not b.is_paid or not b.is_recurring or b.rolled_over then
    return;
  end if;

  insert into public.bills
    (household_id, name, amount_cents, due_date, responsible_roommate_id, is_recurring, split_type)
  values
    -- Postgres keeps month ends sensible: Jan 31 + 1 month = Feb 28/29.
    (b.household_id, b.name, b.amount_cents, (b.due_date + interval '1 month')::date,
     b.responsible_roommate_id, true, b.split_type)
  returning id into v_new;

  if b.split_type = 'equal' then
    -- Re-split between the people on this bill who still live here
    -- (or everyone on it, if none of them do).
    select count(*) into v_active
      from public.bill_shares s
      join public.roommates r on r.id = s.roommate_id
     where s.bill_id = b.id and r.is_active;

    insert into public.bill_shares (household_id, bill_id, roommate_id, amount_cents)
    select b.household_id, v_new, x.roommate_id,
           (b.amount_cents / x.n + case when x.rn <= b.amount_cents % x.n then 1 else 0 end)::integer
      from (
        select s.roommate_id,
               row_number() over (order by r.created_at, r.id) as rn,
               count(*) over () as n
          from public.bill_shares s
          join public.roommates r on r.id = s.roommate_id
         where s.bill_id = b.id and (r.is_active or v_active = 0)
      ) x;
  else
    insert into public.bill_shares (household_id, bill_id, roommate_id, amount_cents)
    select b.household_id, v_new, roommate_id, amount_cents
      from public.bill_shares
     where bill_id = b.id;
  end if;

  update public.bills set rolled_over = true where id = b.id;
end;
$$;

-- Add or edit a bill and its shares in one step.
-- p_shares is a JSON list like [{"roommate_id": "...", "amount_cents": 1234}].
-- For "equal" and "individual" the amounts are worked out here; for "custom"
-- they must add up exactly to the bill total.
create or replace function public.save_bill(
  p_bill_id      uuid,
  p_name         text,
  p_amount_cents integer,
  p_due_date     date,
  p_is_recurring boolean,
  p_split_type   text,
  p_shares       jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_household   uuid;
  v_bill        uuid;
  v_count       integer;
  v_distinct    integer;
  v_sum         bigint;
  v_bad_amount  boolean;
  v_responsible uuid;
begin
  select id into v_household from public.households where owner_id = (select auth.uid());
  if v_household is null then
    raise exception 'Create a household first.';
  end if;

  if p_split_type is null or p_split_type not in ('equal', 'custom', 'individual') then
    raise exception 'Choose a payment type.';
  end if;
  if p_shares is null or jsonb_typeof(p_shares) <> 'array' then
    raise exception 'Choose who pays this bill.';
  end if;

  select count(*), count(distinct x.roommate_id), coalesce(sum(x.amount_cents), 0),
         bool_or(x.amount_cents is null or x.amount_cents < 0)
    into v_count, v_distinct, v_sum, v_bad_amount
    from jsonb_to_recordset(p_shares) as x(roommate_id uuid, amount_cents integer);

  if v_count = 0 then
    raise exception 'Choose at least one roommate for this bill.';
  end if;
  if v_distinct <> v_count then
    raise exception 'Each roommate can only be listed once.';
  end if;
  if p_split_type = 'individual' and v_count <> 1 then
    raise exception 'Choose one roommate to cover the whole bill.';
  end if;
  if p_split_type = 'custom' then
    if v_bad_amount then
      raise exception 'Enter an amount for each roommate.';
    end if;
    if v_sum <> p_amount_cents then
      raise exception 'The custom amounts must add up to the bill total.';
    end if;
  end if;

  if p_split_type = 'individual' then
    select x.roommate_id into v_responsible
      from jsonb_to_recordset(p_shares) as x(roommate_id uuid);
  end if;

  if p_bill_id is null then
    insert into public.bills
      (household_id, name, amount_cents, due_date, is_recurring, split_type, responsible_roommate_id)
    values
      (v_household, p_name, p_amount_cents, p_due_date, p_is_recurring, p_split_type, v_responsible)
    returning id into v_bill;
  else
    update public.bills
       set name = p_name,
           amount_cents = p_amount_cents,
           due_date = p_due_date,
           is_recurring = p_is_recurring,
           split_type = p_split_type,
           responsible_roommate_id = v_responsible
     where id = p_bill_id and household_id = v_household
    returning id into v_bill;
    if v_bill is null then
      raise exception 'That bill was not found.';
    end if;
  end if;

  -- Remove roommates who are no longer on the bill.
  delete from public.bill_shares
   where bill_id = v_bill
     and roommate_id not in (
       select x.roommate_id from jsonb_to_recordset(p_shares) as x(roommate_id uuid)
     );

  -- Add or update everyone else. A share keeps its "paid" status only if
  -- its amount didn't change.
  insert into public.bill_shares (household_id, bill_id, roommate_id, amount_cents)
  select v_household, v_bill, t.roommate_id, t.amt
    from (
      select x.roommate_id,
             case p_split_type
               when 'custom'     then x.amount_cents
               when 'individual' then p_amount_cents
               else (p_amount_cents / count(*) over ()
                     + case when row_number() over (order by r.created_at, r.id)
                                 <= p_amount_cents % count(*) over ()
                            then 1 else 0 end)::integer
             end as amt
        from jsonb_to_recordset(p_shares) as x(roommate_id uuid, amount_cents integer)
        left join public.roommates r
          on r.id = x.roommate_id and r.household_id = v_household
    ) t
  on conflict (bill_id, roommate_id) do update
     set amount_cents = excluded.amount_cents,
         is_paid = public.bill_shares.is_paid
                   and public.bill_shares.amount_cents = excluded.amount_cents,
         paid_at = case
                     when public.bill_shares.is_paid
                      and public.bill_shares.amount_cents = excluded.amount_cents
                     then public.bill_shares.paid_at
                   end;

  perform public.refresh_bill_status(v_bill);
  perform public.roll_over_bill(v_bill);
  return v_bill;
end;
$$;

-- Mark one roommate's share paid or unpaid.
create or replace function public.set_share_paid(p_share_id uuid, p_paid boolean)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_bill uuid;
begin
  update public.bill_shares
     set is_paid = p_paid,
         paid_at = case when p_paid then coalesce(paid_at, now()) end
   where id = p_share_id
  returning bill_id into v_bill;

  if v_bill is null then
    raise exception 'That payment was not found.';
  end if;

  perform public.refresh_bill_status(v_bill);
  perform public.roll_over_bill(v_bill);
end;
$$;

-- Mark every share of a bill paid or unpaid at once.
create or replace function public.set_bill_paid(p_bill_id uuid, p_paid boolean)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not exists (select 1 from public.bills where id = p_bill_id) then
    raise exception 'That bill was not found.';
  end if;

  update public.bill_shares
     set is_paid = p_paid,
         paid_at = case when p_paid then coalesce(paid_at, now()) end
   where bill_id = p_bill_id;

  -- Older bills with no shares: set the bill itself.
  if not exists (select 1 from public.bill_shares where bill_id = p_bill_id) then
    update public.bills
       set is_paid = p_paid,
           paid_at = case when p_paid then coalesce(paid_at, now()) end
     where id = p_bill_id;
  end if;

  perform public.refresh_bill_status(p_bill_id);
  perform public.roll_over_bill(p_bill_id);
end;
$$;

-- Only logged-in users may call these (and RLS limits them to their own data).
revoke all on function public.refresh_bill_status(uuid) from public, anon;
revoke all on function public.roll_over_bill(uuid) from public, anon;
revoke all on function public.save_bill(uuid, text, integer, date, boolean, text, jsonb) from public, anon;
revoke all on function public.set_share_paid(uuid, boolean) from public, anon;
revoke all on function public.set_bill_paid(uuid, boolean) from public, anon;

grant execute on function public.refresh_bill_status(uuid) to authenticated;
grant execute on function public.roll_over_bill(uuid) to authenticated;
grant execute on function public.save_bill(uuid, text, integer, date, boolean, text, jsonb) to authenticated;
grant execute on function public.set_share_paid(uuid, boolean) to authenticated;
grant execute on function public.set_bill_paid(uuid, boolean) to authenticated;

-- Tell the Supabase API about the new table and functions right away.
notify pgrst, 'reload schema';
