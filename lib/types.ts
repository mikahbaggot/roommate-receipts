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
  created_at: string;
};

export type Purchase = {
  id: string;
  item_name: string;
  cost_cents: number;
  purchase_date: string; // "YYYY-MM-DD"
  paid_by_roommate_id: string;
  created_at: string;
};

// What every Server Action returns to the form that called it.
export type ActionResult = { ok: true } | { ok: false; error: string };
