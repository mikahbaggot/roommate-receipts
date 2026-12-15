"use server";

// Server Actions: every change to the database goes through here.
// Each action re-checks who is logged in, and Supabase Row Level Security
// makes sure the row belongs to that person's household.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { friendlyDbError } from "@/lib/data";
import { addOneMonth, isValidISODate, parseMoneyToCents } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function getContext() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: household } = await supabase
    .from("households")
    .select("id")
    .eq("owner_id", user.id)
    .maybeSingle<{ id: string }>();
  if (!household) redirect("/setup");

  return { supabase, householdId: household.id };
}

function fail(error: string): ActionResult {
  return { ok: false, error };
}

function done(): ActionResult {
  // Refresh every page so totals and the recommendation update right away.
  revalidatePath("/", "layout");
  return { ok: true };
}

function dbFail(message: string): ActionResult {
  if (/foreign key/i.test(message)) {
    return fail("That roommate isn't part of this household.");
  }
  return fail(friendlyDbError(message));
}

function readText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

function checkId(id: unknown): id is string {
  return typeof id === "string" && UUID.test(id);
}

// ---------- Auth ----------

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}

// ---------- Household ----------

export async function createHousehold(formData: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const name = readText(formData, "name");
  if (!name) return fail("Give your household a name.");
  if (name.length > 80) return fail("Keep the household name under 80 characters.");

  const rawNames = String(formData.get("roommates") ?? "");
  const names = [
    ...new Set(
      rawNames
        .split(/[\n,]/)
        .map((n) => n.trim().replace(/\s+/g, " "))
        .filter(Boolean)
    ),
  ];
  if (names.some((n) => n.length > 60)) {
    return fail("Roommate names must be 60 characters or fewer.");
  }

  const { data: household, error } = await supabase
    .from("households")
    .insert({ name })
    .select("id")
    .single<{ id: string }>();

  if (error) {
    if (/duplicate key/i.test(error.message)) redirect("/");
    return dbFail(error.message);
  }

  if (names.length > 0) {
    const { error: roommateError } = await supabase
      .from("roommates")
      .insert(names.map((n) => ({ name: n, household_id: household.id })));
    if (roommateError) return dbFail(roommateError.message);
  }

  revalidatePath("/", "layout");
  redirect("/");
}

export async function renameHousehold(formData: FormData): Promise<ActionResult> {
  const { supabase, householdId } = await getContext();
  const name = readText(formData, "name");
  if (!name) return fail("Give your household a name.");
  if (name.length > 80) return fail("Keep the household name under 80 characters.");

  const { error } = await supabase.from("households").update({ name }).eq("id", householdId);
  return error ? dbFail(error.message) : done();
}

// ---------- Roommates ----------

function readRoommateName(formData: FormData): string | ActionResult {
  const name = readText(formData, "name");
  if (!name) return fail("Enter the roommate's name.");
  if (name.length > 60) return fail("Names must be 60 characters or fewer.");
  return name;
}

export async function addRoommate(formData: FormData): Promise<ActionResult> {
  const { supabase, householdId } = await getContext();
  const name = readRoommateName(formData);
  if (typeof name !== "string") return name;

  const { error } = await supabase
    .from("roommates")
    .insert({ name, household_id: householdId });
  return error ? dbFail(error.message) : done();
}

export async function updateRoommate(id: string, formData: FormData): Promise<ActionResult> {
  if (!checkId(id)) return fail("Unknown roommate.");
  const { supabase, householdId } = await getContext();
  const name = readRoommateName(formData);
  if (typeof name !== "string") return name;

  const { error } = await supabase
    .from("roommates")
    .update({ name })
    .eq("id", id)
    .eq("household_id", householdId);
  return error ? dbFail(error.message) : done();
}

// "Removing" keeps the row (is_active = false) so expense history is preserved.
export async function setRoommateActive(id: string, active: boolean): Promise<ActionResult> {
  if (!checkId(id)) return fail("Unknown roommate.");
  const { supabase, householdId } = await getContext();

  const { error } = await supabase
    .from("roommates")
    .update({ is_active: active, removed_at: active ? null : new Date().toISOString() })
    .eq("id", id)
    .eq("household_id", householdId);
  return error ? dbFail(error.message) : done();
}

// ---------- Bills ----------

export async function saveBill(id: string | null, formData: FormData): Promise<ActionResult> {
  if (id !== null && !checkId(id)) return fail("Unknown bill.");
  const { supabase, householdId } = await getContext();

  const name = readText(formData, "name");
  if (!name) return fail("Enter the bill name (for example, Rent).");
  if (name.length > 80) return fail("Keep the bill name under 80 characters.");

  const amount = parseMoneyToCents(readText(formData, "amount"));
  if (amount === null || amount <= 0) return fail("Enter an amount like 45.99.");
  if (amount > 100_000_000) return fail("That amount is too large.");

  const dueDate = readText(formData, "due_date");
  if (!isValidISODate(dueDate)) return fail("Pick a due date.");

  const responsible = readText(formData, "responsible_roommate_id");
  if (responsible && !checkId(responsible)) return fail("Pick a roommate from the list.");

  const fields = {
    name,
    amount_cents: amount,
    due_date: dueDate,
    responsible_roommate_id: responsible || null,
    is_recurring: formData.get("is_recurring") === "on",
  };

  const { error } =
    id === null
      ? await supabase.from("bills").insert({ ...fields, household_id: householdId })
      : await supabase.from("bills").update(fields).eq("id", id).eq("household_id", householdId);
  return error ? dbFail(error.message) : done();
}

// Marking a recurring bill paid also creates next month's copy (once).
export async function setBillPaid(id: string, paid: boolean): Promise<ActionResult> {
  if (!checkId(id)) return fail("Unknown bill.");
  const { supabase, householdId } = await getContext();

  const { data: bill, error } = await supabase
    .from("bills")
    .update({ is_paid: paid, paid_at: paid ? new Date().toISOString() : null })
    .eq("id", id)
    .eq("household_id", householdId)
    .select("name, amount_cents, due_date, responsible_roommate_id, is_recurring, rolled_over")
    .single<{
      name: string;
      amount_cents: number;
      due_date: string;
      responsible_roommate_id: string | null;
      is_recurring: boolean;
      rolled_over: boolean;
    }>();
  if (error) return dbFail(error.message);

  if (paid && bill.is_recurring && !bill.rolled_over) {
    const { error: copyError } = await supabase.from("bills").insert({
      household_id: householdId,
      name: bill.name,
      amount_cents: bill.amount_cents,
      due_date: addOneMonth(bill.due_date),
      responsible_roommate_id: bill.responsible_roommate_id,
      is_recurring: true,
    });
    if (copyError) return dbFail(copyError.message);

    await supabase
      .from("bills")
      .update({ rolled_over: true })
      .eq("id", id)
      .eq("household_id", householdId);
  }

  return done();
}

export async function deleteBill(id: string): Promise<ActionResult> {
  if (!checkId(id)) return fail("Unknown bill.");
  const { supabase, householdId } = await getContext();
  const { error } = await supabase
    .from("bills")
    .delete()
    .eq("id", id)
    .eq("household_id", householdId);
  return error ? dbFail(error.message) : done();
}

// ---------- Household purchases ----------

export async function savePurchase(id: string | null, formData: FormData): Promise<ActionResult> {
  if (id !== null && !checkId(id)) return fail("Unknown purchase.");
  const { supabase, householdId } = await getContext();

  const itemName = readText(formData, "item_name");
  if (!itemName) return fail("Enter what was bought (for example, Toilet paper).");
  if (itemName.length > 80) return fail("Keep the item name under 80 characters.");

  const cost = parseMoneyToCents(readText(formData, "cost"));
  if (cost === null || cost <= 0) return fail("Enter a cost like 12.49.");
  if (cost > 100_000_000) return fail("That cost is too large.");

  const date = readText(formData, "purchase_date");
  if (!isValidISODate(date)) return fail("Pick the purchase date.");

  const paidBy = readText(formData, "paid_by_roommate_id");
  if (!checkId(paidBy)) return fail("Choose which roommate paid.");

  const fields = {
    item_name: itemName,
    cost_cents: cost,
    purchase_date: date,
    paid_by_roommate_id: paidBy,
  };

  const { error } =
    id === null
      ? await supabase.from("purchases").insert({ ...fields, household_id: householdId })
      : await supabase
          .from("purchases")
          .update(fields)
          .eq("id", id)
          .eq("household_id", householdId);
  return error ? dbFail(error.message) : done();
}

export async function deletePurchase(id: string): Promise<ActionResult> {
  if (!checkId(id)) return fail("Unknown purchase.");
  const { supabase, householdId } = await getContext();
  const { error } = await supabase
    .from("purchases")
    .delete()
    .eq("id", id)
    .eq("household_id", householdId);
  return error ? dbFail(error.message) : done();
}
