"use server";

// Server Actions: every change to the database goes through here.
// Each action re-checks who is logged in, and Supabase Row Level Security
// makes sure the row belongs to that person's household.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { friendlyDbError } from "@/lib/data";
import { formatCents, isValidISODate, parseMoneyToCents } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult, SplitType } from "@/lib/types";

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

type ShareInput = { roommate_id: string; amount_cents?: number };

// Reads the "who pays" part of the bill form into a list of shares.
function readShares(
  formData: FormData,
  splitType: SplitType,
  totalCents: number
): ShareInput[] | ActionResult {
  if (splitType === "individual") {
    const id = readText(formData, "individual_roommate_id");
    if (!checkId(id)) return fail("Choose the roommate who covers this bill.");
    return [{ roommate_id: id }];
  }

  if (splitType === "equal") {
    const ids = [...new Set(formData.getAll("equal_roommate_ids").map(String))].filter(checkId);
    if (ids.length === 0) return fail("Choose at least one roommate to split this bill with.");
    // The database works out the equal amounts.
    return ids.map((id) => ({ roommate_id: id }));
  }

  // Custom: one "custom_<roommate id>" field per roommate.
  const shares: ShareInput[] = [];
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("custom_")) continue;
    const id = key.slice("custom_".length);
    const text = String(value).trim();
    if (!checkId(id) || text === "") continue;
    const cents = parseMoneyToCents(text);
    if (cents === null) return fail("Enter each roommate's amount like 25.50.");
    if (cents > 0) shares.push({ roommate_id: id, amount_cents: cents });
  }
  if (shares.length === 0) return fail("Enter how much at least one roommate owes.");
  const sum = shares.reduce((total, s) => total + (s.amount_cents ?? 0), 0);
  if (sum !== totalCents) {
    const diff = Math.abs(totalCents - sum);
    return fail(
      `The custom amounts add up to ${formatCents(sum)}, but the bill is ${formatCents(totalCents)}. ` +
        `${sum < totalCents ? "Add" : "Remove"} ${formatCents(diff)} so they match.`
    );
  }
  return shares;
}

export async function saveBill(id: string | null, formData: FormData): Promise<ActionResult> {
  if (id !== null && !checkId(id)) return fail("Unknown bill.");
  const { supabase } = await getContext();

  const name = readText(formData, "name");
  if (!name) return fail("Enter the bill name (for example, Rent).");
  if (name.length > 80) return fail("Keep the bill name under 80 characters.");

  const amount = parseMoneyToCents(readText(formData, "amount"));
  if (amount === null || amount <= 0) return fail("Enter an amount like 45.99.");
  if (amount > 100_000_000) return fail("That amount is too large.");

  const dueDate = readText(formData, "due_date");
  if (!isValidISODate(dueDate)) return fail("Pick a due date.");

  const splitType = readText(formData, "split_type") as SplitType;
  if (!["equal", "custom", "individual"].includes(splitType)) {
    return fail("Choose how this bill is paid.");
  }

  const shares = readShares(formData, splitType, amount);
  if (!Array.isArray(shares)) return shares;

  // One database call saves the bill and its shares together, so a bill can
  // never end up half-saved.
  const { error } = await supabase.rpc("save_bill", {
    p_bill_id: id,
    p_name: name,
    p_amount_cents: amount,
    p_due_date: dueDate,
    p_is_recurring: formData.get("is_recurring") === "on",
    p_split_type: splitType,
    p_shares: shares,
  });
  return error ? dbFail(error.message) : done();
}

// Mark every roommate's share of a bill paid (or unpaid) at once.
// A recurring bill creates next month's copy once it's fully paid.
export async function setBillPaid(id: string, paid: boolean): Promise<ActionResult> {
  if (!checkId(id)) return fail("Unknown bill.");
  const { supabase } = await getContext();
  const { error } = await supabase.rpc("set_bill_paid", { p_bill_id: id, p_paid: paid });
  return error ? dbFail(error.message) : done();
}

// Mark one roommate's share paid or unpaid. The bill becomes "Paid" only when
// every share is paid.
export async function setSharePaid(shareId: string, paid: boolean): Promise<ActionResult> {
  if (!checkId(shareId)) return fail("Unknown payment.");
  const { supabase } = await getContext();
  const { error } = await supabase.rpc("set_share_paid", { p_share_id: shareId, p_paid: paid });
  return error ? dbFail(error.message) : done();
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

// Reads a whole number like "12" (for item counts). Returns null if invalid.
function readCount(formData: FormData, key: string): number | null {
  const text = readText(formData, key);
  if (!/^\d{1,6}$/.test(text)) return null;
  const n = Number(text);
  return n <= 100_000 ? n : null;
}

// Saves a purchase. If "Track in inventory" is ticked, the same database call
// also restocks the item, so the cost is recorded once (as this purchase)
// and the count goes up by the quantity bought.
export async function savePurchase(id: string | null, formData: FormData): Promise<ActionResult> {
  if (id !== null && !checkId(id)) return fail("Unknown purchase.");
  const { supabase } = await getContext();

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

  const track = formData.get("track_inventory") === "on";
  let itemId: string | null = null;
  let unit: string | null = null;
  let lowThreshold: number | null = null;
  let quantity: number | null = null;

  if (track) {
    quantity = readCount(formData, "quantity");
    if (quantity === null || quantity < 1) return fail("Enter how many you bought, like 12.");
    const chosen = readText(formData, "inventory_item_id");
    if (chosen) {
      if (!checkId(chosen)) return fail("Choose an inventory item.");
      itemId = chosen;
    } else {
      if (itemName.length > 60) return fail("Keep tracked item names under 60 characters.");
      unit = readText(formData, "unit");
      if (!unit) return fail("Enter a unit, like rolls or bottles.");
      if (unit.length > 20) return fail("Keep the unit under 20 characters.");
      lowThreshold = readCount(formData, "low_threshold");
      if (lowThreshold === null) return fail("Enter a low-stock number, like 4.");
    }
  }

  const { error } = await supabase.rpc("save_purchase", {
    p_purchase_id: id,
    p_item_name: itemName,
    p_cost_cents: cost,
    p_purchase_date: date,
    p_paid_by: paidBy,
    p_track: track,
    p_item_id: itemId,
    p_unit: unit,
    p_low_threshold: lowThreshold,
    p_quantity: quantity,
  });
  return error ? dbFail(error.message) : done();
}

// Deleting a tracked purchase also takes its units back out of inventory.
export async function deletePurchase(id: string): Promise<ActionResult> {
  if (!checkId(id)) return fail("Unknown purchase.");
  const { supabase } = await getContext();
  const { error } = await supabase.rpc("delete_purchase", { p_purchase_id: id });
  return error ? dbFail(error.message) : done();
}

// ---------- Inventory ----------

function readItemFields(formData: FormData) {
  const name = readText(formData, "name");
  if (!name) return fail("Enter the item name, like Toilet paper.");
  if (name.length > 60) return fail("Keep the item name under 60 characters.");
  const unit = readText(formData, "unit");
  if (!unit) return fail("Enter a unit, like rolls or bottles.");
  if (unit.length > 20) return fail("Keep the unit under 20 characters.");
  const lowThreshold = readCount(formData, "low_threshold");
  if (lowThreshold === null) return fail("Enter a low-stock number, like 4.");
  return { name, unit, low_threshold: lowThreshold };
}

// Start tracking something you already have at home (no money recorded).
export async function addInventoryItem(formData: FormData): Promise<ActionResult> {
  const { supabase, householdId } = await getContext();
  const fields = readItemFields(formData);
  if ("ok" in fields) return fields;
  const quantity = readCount(formData, "quantity");
  if (quantity === null) return fail("Enter how many you have now (0 or more).");
  const { error } = await supabase.from("inventory_items").insert({
    ...fields,
    household_id: householdId,
    quantity,
    full_quantity: quantity,
  });
  return error ? dbFail(error.message) : done();
}

export async function updateInventoryItem(id: string, formData: FormData): Promise<ActionResult> {
  if (!checkId(id)) return fail("Unknown item.");
  const { supabase, householdId } = await getContext();
  const fields = readItemFields(formData);
  if ("ok" in fields) return fields;
  const { error } = await supabase
    .from("inventory_items")
    .update({ ...fields, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("household_id", householdId);
  return error ? dbFail(error.message) : done();
}

// Stops tracking an item. Its purchases (and their costs) are kept.
export async function deleteInventoryItem(id: string): Promise<ActionResult> {
  if (!checkId(id)) return fail("Unknown item.");
  const { supabase, householdId } = await getContext();
  const { error } = await supabase
    .from("inventory_items")
    .delete()
    .eq("id", id)
    .eq("household_id", householdId);
  return error ? dbFail(error.message) : done();
}

// "Used one" (-1) or fix the count (+1). This never records any money.
export async function adjustInventory(id: string, change: 1 | -1): Promise<ActionResult> {
  if (!checkId(id) || (change !== 1 && change !== -1)) return fail("Unknown item.");
  const { supabase } = await getContext();
  const { error } = await supabase.rpc("adjust_inventory", { p_item_id: id, p_change: change });
  return error ? dbFail(error.message) : done();
}
