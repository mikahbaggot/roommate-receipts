// Pure calculation helpers. They don't talk to the database, so they're
// easy to test and are shared by every page.

import { daysBetween, formatCents, formatDate } from "./format";
import type { Bill, BillShare, BillWithShares, InventoryItem, Purchase, Roommate } from "./types";

// ---------- Equal shares ----------

// Split a total into `people` shares that add up exactly. Leftover cents go
// to the first shares, e.g. $10.00 / 3 → [334, 333, 333].
export function splitEvenly(totalCents: number, people: number): number[] {
  if (people <= 0) return [];
  const base = Math.floor(totalCents / people);
  const extra = totalCents - base * people;
  return Array.from({ length: people }, (_, i) => base + (i < extra ? 1 : 0));
}

// A short "≈ $33.34 each" style label for one bill.
export function shareLabel(totalCents: number, people: number): string {
  if (people <= 0) return "Add roommates to split";
  const shares = splitEvenly(totalCents, people);
  const exact = shares.every((s) => s === shares[0]);
  return `${exact ? "" : "≈ "}${formatCents(shares[0])} each`;
}

// ---------- Contributions ----------

export type Contribution = {
  roommate: Roommate;
  purchaseCents: number;
  purchaseCount: number;
  lastPurchaseDate: string | null;
  // Monthly bills (kept completely separate from purchases):
  billCents: number; // total of this roommate's bill shares
  billPaidCents: number; // how much of that they've paid
  billCount: number;
};

export function contributions(
  roommates: Roommate[],
  purchases: Purchase[],
  shares: BillShare[]
): Contribution[] {
  const byId = new Map<string, Contribution>(
    roommates.map((r) => [
      r.id,
      {
        roommate: r,
        purchaseCents: 0,
        purchaseCount: 0,
        lastPurchaseDate: null,
        billCents: 0,
        billPaidCents: 0,
        billCount: 0,
      },
    ])
  );

  for (const p of purchases) {
    const c = byId.get(p.paid_by_roommate_id);
    if (!c) continue;
    c.purchaseCents += p.cost_cents;
    c.purchaseCount += 1;
    if (!c.lastPurchaseDate || p.purchase_date > c.lastPurchaseDate) {
      c.lastPurchaseDate = p.purchase_date;
    }
  }

  for (const s of shares) {
    const c = byId.get(s.roommate_id);
    if (!c) continue;
    c.billCents += s.amount_cents;
    if (s.is_paid) c.billPaidCents += s.amount_cents;
    c.billCount += 1;
  }

  return [...byId.values()];
}

// ---------- Next purchase recommendation ----------

export type Recommendation = {
  roommate: Roommate;
  reason: string;
  // Active roommates from least to most spent, in tie-break order.
  standings: Contribution[];
};

/*
 * Who should buy the next household essential?
 * Only ACTIVE roommates and only HOUSEHOLD PURCHASES count (bills don't).
 *
 * 1. Whoever has spent the least.
 * 2. Tie → whoever bought something longest ago (never bought = first).
 * 3. Still tied → whoever joined the household first.
 * 4. Still tied → alphabetical by name (so the answer never flips randomly).
 */
export function recommendNextBuyer(
  roommates: Roommate[],
  purchases: Purchase[]
): Recommendation | null {
  const active = roommates.filter((r) => r.is_active);
  if (active.length === 0) return null;

  const standings = contributions(active, purchases, []).sort(compareForTurn);
  const pick = standings[0];
  const name = pick.roommate.name;

  if (standings.length === 1) {
    return {
      roommate: pick.roommate,
      standings,
      reason: `${name} is the only active roommate, so it's their turn. Add more roommates to share the load.`,
    };
  }

  const tied = standings.filter((c) => c.purchaseCents === pick.purchaseCents);
  const spent = formatCents(pick.purchaseCents);

  if (tied.length === 1) {
    const next = standings[1];
    const gap = formatCents(next.purchaseCents - pick.purchaseCents);
    const lead =
      pick.purchaseCents === 0
        ? `${name} hasn't bought any household essentials yet`
        : `${name} has spent ${spent} on household essentials, the least of anyone`;
    return {
      roommate: pick.roommate,
      standings,
      reason: `${lead}. ${next.roommate.name} is next at ${formatCents(next.purchaseCents)} (${gap} more).`,
    };
  }

  // Tie on the amount spent: explain which tie-breaker decided it.
  const others = tied.slice(1);
  const tiedNames = joinNames(tied.map((c) => c.roommate.name));
  const head =
    pick.purchaseCents === 0
      ? `${tiedNames} haven't bought anything yet.`
      : `${tiedNames} are tied at ${spent}.`;

  let because: string;
  const rival = others[0];
  if (pick.lastPurchaseDate !== rival.lastPurchaseDate) {
    because = pick.lastPurchaseDate
      ? `${name}'s last purchase (${formatDate(pick.lastPurchaseDate)}) was the longest ago.`
      : `${name} is the only one of them who hasn't made a purchase yet.`;
  } else if (pick.roommate.created_at !== rival.roommate.created_at) {
    because = `${name} joined the household first, so they go first.`;
  } else {
    because = `${name} comes first alphabetically.`;
  }

  return {
    roommate: pick.roommate,
    standings,
    reason: `${head} ${because}`,
  };
}

function compareForTurn(a: Contribution, b: Contribution): number {
  if (a.purchaseCents !== b.purchaseCents) return a.purchaseCents - b.purchaseCents;
  // Never purchased ("") sorts before any date.
  const lastA = a.lastPurchaseDate ?? "";
  const lastB = b.lastPurchaseDate ?? "";
  if (lastA !== lastB) return lastA < lastB ? -1 : 1;
  if (a.roommate.created_at !== b.roommate.created_at) {
    return a.roommate.created_at < b.roommate.created_at ? -1 : 1;
  }
  return a.roommate.name.localeCompare(b.roommate.name);
}

function joinNames(names: string[]): string {
  if (names.length <= 2) return names.join(" and ");
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}

// ---------- Bills ----------

// Overall payment status of a bill, based on its roommates' shares.
export type PaymentStatus = "unpaid" | "partial" | "paid";

export type BillSummary = {
  totalCents: number;
  paidCents: number;
  remainingCents: number;
  status: PaymentStatus;
};

export function billSummary(bill: BillWithShares): BillSummary {
  const totalCents = bill.amount_cents;
  if (bill.shares.length === 0) {
    // Older bill with no one assigned: only the bill's own flag exists.
    const paidCents = bill.is_paid ? totalCents : 0;
    return {
      totalCents,
      paidCents,
      remainingCents: totalCents - paidCents,
      status: bill.is_paid ? "paid" : "unpaid",
    };
  }
  const paidCents = sumCents(bill.shares.filter((s) => s.is_paid), (s) => s.amount_cents);
  const remainingCents = sumCents(bill.shares.filter((s) => !s.is_paid), (s) => s.amount_cents);
  const paidCount = bill.shares.filter((s) => s.is_paid).length;
  const status: PaymentStatus =
    paidCount === bill.shares.length ? "paid" : paidCount > 0 ? "partial" : "unpaid";
  return { totalCents, paidCents, remainingCents, status };
}

export const SPLIT_LABELS: Record<BillWithShares["split_type"], string> = {
  equal: "Split equally",
  custom: "Custom split",
  individual: "One person pays",
};

export type BillStatus = "paid" | "overdue" | "due-soon" | "upcoming";

export function billStatus(bill: Bill, today: string): BillStatus {
  if (bill.is_paid) return "paid";
  const days = daysBetween(today, bill.due_date);
  if (days < 0) return "overdue";
  if (days <= 7) return "due-soon";
  return "upcoming";
}

export function dueLabel(bill: Bill, today: string): string {
  const days = daysBetween(today, bill.due_date);
  if (bill.is_paid) return `Paid · was due ${formatDate(bill.due_date)}`;
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  if (days < 0) {
    const late = -days;
    return `${late} day${late === 1 ? "" : "s"} overdue`;
  }
  return `Due in ${days} days`;
}

// Bills whose due date is in the same month as `today` ("YYYY-MM").
export function billsInMonth<T extends Bill>(bills: T[], today: string): T[] {
  const month = today.slice(0, 7);
  return bills.filter((b) => b.due_date.slice(0, 7) === month);
}

export function sumCents<T>(items: T[], pick: (item: T) => number): number {
  return items.reduce((total, item) => total + pick(item), 0);
}

// ---------- Inventory ----------

export type StockStatus = "in-stock" | "low" | "out";

export function stockStatus(item: InventoryItem): StockStatus {
  if (item.quantity <= 0) return "out";
  if (item.quantity <= item.low_threshold) return "low";
  return "in-stock";
}

// How full the progress bar is (0-100), compared with the last restock.
export function stockPercent(item: InventoryItem): number {
  const full = Math.max(item.full_quantity, item.quantity, item.low_threshold + 1, 1);
  return Math.round((item.quantity / full) * 100);
}

// Items that are running low or out, out-of-stock first.
export function shoppingList(items: InventoryItem[]): InventoryItem[] {
  return items
    .filter((i) => stockStatus(i) !== "in-stock")
    .sort((a, b) => a.quantity - b.quantity || a.name.localeCompare(b.name));
}

export function unitLabel(count: number, unit: string): string {
  // "1 rolls" reads oddly, so use the singular for exactly one.
  if (count !== 1) return `${count} ${unit}`;
  const singular = /(x|ch|sh|ss)es$/i.test(unit)
    ? unit.slice(0, -2) // boxes -> box
    : /[^s]s$/i.test(unit)
      ? unit.slice(0, -1) // rolls -> roll
      : unit;
  return `1 ${singular}`;
}
