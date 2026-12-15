// Shapes of the rows stored in Supabase (see supabase/schema.sql).

export type Household = {
  id: string;
  name: string;
  created_at: string;
};

export type Roommate = {
  id: string;
  name: string;
  is_active: boolean;
  removed_at: string | null;
  created_at: string;
};

export type Bill = {
  id: string;
  name: string;
  amount_cents: number;
  due_date: string; // "YYYY-MM-DD"
  responsible_roommate_id: string | null;
  is_paid: boolean;
  paid_at: string | null;
  is_recurring: boolean;
  rolled_over: boolean;
  split_type: SplitType;
  created_at: string;
};

// How a bill is divided between roommates.
//   equal      → split evenly between the roommates chosen
//   custom     → each roommate owes an amount you type in
//   individual → one roommate covers the whole bill
export type SplitType = "equal" | "custom" | "individual";

// One roommate's part of a bill, with its own paid/unpaid status.
export type BillShare = {
  id: string;
  bill_id: string;
  roommate_id: string;
  amount_cents: number;
  is_paid: boolean;
  paid_at: string | null;
};

export type BillWithShares = Bill & { shares: BillShare[] };

export type Purchase = {
  id: string;
  item_name: string;
  cost_cents: number;
  purchase_date: string; // "YYYY-MM-DD"
  paid_by_roommate_id: string;
  // Optional inventory tracking: this purchase added `quantity` of the item.
  inventory_item_id: string | null;
  quantity: number | null;
  created_at: string;
};

// A household item whose remaining count is tracked (toilet paper, soap...).
export type InventoryItem = {
  id: string;
  name: string;
  unit: string; // rolls, bottles, pods...
  quantity: number;
  low_threshold: number; // "Running low" at or below this
  full_quantity: number; // count after the last restock (for the progress bar)
  updated_at: string;
};

// What every Server Action returns to the form that called it.
export type ActionResult = { ok: true } | { ok: false; error: string };
