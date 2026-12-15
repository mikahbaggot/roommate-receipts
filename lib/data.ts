import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isSupabaseConfigured } from "./supabase/config";
import { createClient } from "./supabase/server";
import type { Bill, Household, Purchase, Roommate } from "./types";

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

  const [roommates, bills, purchases] = await Promise.all([
    supabase
      .from("roommates")
      .select("id, name, is_active, removed_at, created_at")
      .eq("household_id", household.id)
      .order("created_at")
      .overrideTypes<Roommate[], { merge: false }>(),
    supabase
      .from("bills")
      .select(
        "id, name, amount_cents, due_date, responsible_roommate_id, is_paid, paid_at, is_recurring, rolled_over, created_at"
      )
      .eq("household_id", household.id)
      .order("due_date")
      .overrideTypes<Bill[], { merge: false }>(),
    supabase
      .from("purchases")
      .select("id, item_name, cost_cents, purchase_date, paid_by_roommate_id, created_at")
      .eq("household_id", household.id)
      .order("purchase_date", { ascending: false })
      .order("created_at", { ascending: false })
      .overrideTypes<Purchase[], { merge: false }>(),
  ]);

  for (const result of [roommates, bills, purchases]) {
    if (result.error) throw new Error(friendlyDbError(result.error.message));
  }

  return {
    household,
    roommates: roommates.data ?? [],
    bills: bills.data ?? [],
    purchases: purchases.data ?? [],
  };
}

export function friendlyDbError(message: string): string {
  if (/relation .* does not exist|Could not find the table/i.test(message)) {
    return "The database tables are missing. Run supabase/schema.sql in your Supabase project's SQL Editor.";
  }
  return message;
}
