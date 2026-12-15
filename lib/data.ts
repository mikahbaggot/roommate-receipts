import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isSupabaseConfigured } from "./supabase/config";
import { createClient } from "./supabase/server";
import type { Bill, BillShare, BillWithShares, Household, InventoryItem, Purchase, Roommate } from "./types";

// The logged-in user's household, or a redirect to /login or /setup.
// Row Level Security in Supabase also guarantees nobody can read another
// account's data, even if this code had a bug.
export async function requireHousehold() {
  // Always render per request (never as a static page): data is per user.
  await connection();
  if (!isSupabaseConfigured) redirect("/login");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: household, error } = await supabase
    .from("households")
    .select("id, name, created_at")
    .eq("owner_id", user.id)
    .maybeSingle<Household>();

  if (error) throw new Error(friendlyDbError(error.message));
  if (!household) redirect("/setup");

  return { supabase, household, user };
}

// Everything the pages need, loaded in parallel.
export async function loadHouseholdData() {
  const { supabase, household } = await requireHousehold();

  const [roommates, bills, purchases, shares, inventory] = await Promise.all([
    supabase
      .from("roommates")
      .select("id, name, is_active, removed_at, created_at")
      .eq("household_id", household.id)
      .order("created_at")
      .order("id") // same tie-break the database uses when splitting
      .overrideTypes<Roommate[], { merge: false }>(),
    supabase
      .from("bills")
      .select(
        "id, name, amount_cents, due_date, responsible_roommate_id, is_paid, paid_at, is_recurring, rolled_over, split_type, created_at"
      )
      .eq("household_id", household.id)
      .order("due_date")
      .overrideTypes<Bill[], { merge: false }>(),
    supabase
      .from("purchases")
      .select("id, item_name, cost_cents, purchase_date, paid_by_roommate_id, inventory_item_id, quantity, created_at")
      .eq("household_id", household.id)
      .order("purchase_date", { ascending: false })
      .order("created_at", { ascending: false })
      .overrideTypes<Purchase[], { merge: false }>(),
    supabase
      .from("bill_shares")
      .select("id, bill_id, roommate_id, amount_cents, is_paid, paid_at")
      .eq("household_id", household.id)
      .overrideTypes<BillShare[], { merge: false }>(),
    supabase
      .from("inventory_items")
      .select("id, name, unit, quantity, low_threshold, full_quantity, updated_at")
      .eq("household_id", household.id)
      .order("name")
      .overrideTypes<InventoryItem[], { merge: false }>(),
  ]);

  for (const result of [roommates, bills, purchases, shares, inventory]) {
    if (result.error) throw new Error(friendlyDbError(result.error.message));
  }

  // Attach each bill's shares, listed in the order roommates joined.
  const roommateList = roommates.data ?? [];
  const joinOrder = new Map(roommateList.map((r, i) => [r.id, i]));
  const shareList = (shares.data ?? []).sort(
    (a, b) => (joinOrder.get(a.roommate_id) ?? 0) - (joinOrder.get(b.roommate_id) ?? 0)
  );
  const billsWithShares: BillWithShares[] = (bills.data ?? []).map((bill) => ({
    ...bill,
    shares: shareList.filter((s) => s.bill_id === bill.id),
  }));

  return {
    household,
    roommates: roommateList,
    bills: billsWithShares,
    shares: shareList,
    purchases: purchases.data ?? [],
    inventory: inventory.data ?? [],
  };
}

export function friendlyDbError(message: string): string {
  if (/bill_shares|split_type|save_bill|set_share_paid|set_bill_paid/i.test(message) &&
      /does not exist|Could not find/i.test(message)) {
    return "The bill-splitting update hasn't been added to the database yet. Run supabase/migrations/002_bill_shares.sql in your Supabase project's SQL Editor.";
  }
  if (/inventory|save_purchase|delete_purchase|adjust_inventory|purchases\.quantity/i.test(message) &&
      /does not exist|Could not find/i.test(message)) {
    return "The inventory update hasn't been added to the database yet. Run supabase/migrations/003_inventory.sql in your Supabase project's SQL Editor.";
  }
  if (/inventory_items_household_name_idx/i.test(message)) {
    return "You're already tracking an item with that name.";
  }
  if (/relation .* does not exist|Could not find the table/i.test(message)) {
    return "The database tables are missing. Run supabase/schema.sql in your Supabase project's SQL Editor.";
  }
  return message;
}
