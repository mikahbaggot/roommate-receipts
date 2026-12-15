"use client";

import { useState } from "react";
import { deletePurchase, savePurchase } from "@/app/actions";
import { ActionButton, FormError, QuickFill, useActionForm } from "@/components/forms";
import { Badge, btn, field } from "@/components/ui";
import { unitLabel } from "@/lib/calc";
import { centsToInput, formatCents, formatDate } from "@/lib/format";
import type { InventoryItem, Purchase, Roommate } from "@/lib/types";

// Common items, with the unit they're usually counted in.
const COMMON_ITEMS: Record<string, string> = {
  "Toilet paper": "rolls",
  "Paper towels": "rolls",
  "Dish soap": "bottles",
  "Cleaning supplies": "items",
  "Trash bags": "bags",
  "Laundry detergent": "pods",
};
export const UNIT_SUGGESTIONS = ["rolls", "bags", "pods", "bottles", "boxes", "packs", "cans", "items"];

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

type Option = { id: string; name: string };

export function PurchaseForm({
  purchase,
  roommates,
  inventory,
  today,
  defaultPayerId,
  onDone,
}: {
  purchase?: Purchase;
  roommates: Option[];
  inventory: InventoryItem[];
  today: string;
  defaultPayerId?: string;
  onDone?: () => void;
}) {
  const [itemName, setItemName] = useState(purchase?.item_name ?? "");
  // Inventory tracking is optional: off unless this purchase was tracked.
  const [track, setTrack] = useState(purchase?.inventory_item_id != null);
  // "auto" = use the tracked item with the same name, or make a new one.
  const [choice, setChoice] = useState<string>(purchase?.inventory_item_id ?? "auto");
  const [unit, setUnit] = useState("");

  const reset = () => {
    setItemName(purchase?.item_name ?? "");
    setTrack(purchase?.inventory_item_id != null);
    setChoice(purchase?.inventory_item_id ?? "auto");
    setUnit("");
    onDone?.();
  };
  const { onSubmit, error, pending } = useActionForm(
    (formData) => savePurchase(purchase?.id ?? null, formData),
    reset
  );
  const idPrefix = purchase ? `purchase-${purchase.id}` : "new-purchase";

  const matched = inventory.find((i) => sameName(i.name, itemName));
  const selectedId = choice === "auto" ? (matched?.id ?? "") : choice;
  const selected = inventory.find((i) => i.id === selectedId);

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label htmlFor={`${idPrefix}-item`} className={field.label}>
          Item
        </label>
        <input
          id={`${idPrefix}-item`}
          name="item_name"
          required
          maxLength={80}
          value={itemName}
          onChange={(e) => setItemName(e.target.value)}
          placeholder="e.g. Paper towels"
          className={field.input}
        />
        {!purchase && (
          <QuickFill
            options={Object.keys(COMMON_ITEMS)}
            onPick={(value) => {
              setItemName(value);
              setUnit(COMMON_ITEMS[value] ?? "");
            }}
          />
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${idPrefix}-cost`} className={field.label}>
            Cost ($)
          </label>
          <input
            id={`${idPrefix}-cost`}
            name="cost"
            required
            inputMode="decimal"
            defaultValue={purchase ? centsToInput(purchase.cost_cents) : undefined}
            placeholder="0.00"
            className={field.input}
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-date`} className={field.label}>
            Purchase date
          </label>
          <input
            id={`${idPrefix}-date`}
            name="purchase_date"
            type="date"
            required
            max={today}
            defaultValue={purchase?.purchase_date ?? today}
            className={field.input}
          />
        </div>
      </div>

      <div>
        <label htmlFor={`${idPrefix}-who`} className={field.label}>
          Paid by
        </label>
        <select
          id={`${idPrefix}-who`}
          name="paid_by_roommate_id"
          required
          defaultValue={purchase?.paid_by_roommate_id ?? defaultPayerId ?? ""}
          className={field.input}
        >
          <option value="" disabled>
            Choose a roommate
          </option>
          {roommates.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </div>

      {/* Optional inventory tracking */}
      <div className="rounded-2xl bg-cream p-4 ring-1 ring-berry-100">
        <label className="flex items-start gap-2.5 text-sm text-stone-700">
          <input
            type="checkbox"
            name="track_inventory"
            checked={track}
            onChange={(e) => setTrack(e.target.checked)}
            className="mt-0.5 size-4 accent-berry-700"
          />
          <span>
            <span className="font-medium">Track in inventory</span>
            <span className="block text-stone-500">Optional. Adds what you bought to the Inventory count.</span>
          </span>
        </label>

        {track && (
          <div className="mt-4 space-y-4">
            {inventory.length > 0 && (
              <div>
                <label htmlFor={`${idPrefix}-inv`} className={field.label}>
                  Inventory item
                </label>
                <select
                  id={`${idPrefix}-inv`}
                  name="inventory_item_id"
                  value={selectedId}
                  onChange={(e) => setChoice(e.target.value)}
                  className={field.input}
                >
                  <option value="">New item{itemName.trim() ? `: ${itemName.trim()}` : ""}</option>
                  {inventory.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} ({unitLabel(i.quantity, i.unit)} left)
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label htmlFor={`${idPrefix}-qty`} className={field.label}>
                Quantity purchased
              </label>
              <div className="mt-1 flex items-center gap-2">
                <input
                  id={`${idPrefix}-qty`}
                  name="quantity"
                  required
                  inputMode="numeric"
                  pattern="[0-9]*"
                  defaultValue={purchase?.quantity ?? undefined}
                  placeholder="e.g. 12"
                  className={`${field.input} mt-0 w-28`}
                />
                <span className="text-sm text-stone-600">{selected ? selected.unit : unit || "units"}</span>
              </div>
            </div>

            {!selected && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor={`${idPrefix}-unit`} className={field.label}>
                    Unit type
                  </label>
                  <input
                    id={`${idPrefix}-unit`}
                    name="unit"
                    required
                    maxLength={20}
                    list="unit-suggestions"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="rolls, pods..."
                    className={field.input}
                  />
                  <datalist id="unit-suggestions">
                    {UNIT_SUGGESTIONS.map((u) => (
                      <option key={u} value={u} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label htmlFor={`${idPrefix}-low`} className={field.label}>
                    Running low at
                  </label>
                  <input
                    id={`${idPrefix}-low`}
                    name="low_threshold"
                    required
                    inputMode="numeric"
                    pattern="[0-9]*"
                    defaultValue={2}
                    className={field.input}
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <FormError message={error} />
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className={`${btn.primary} flex-1`}>
          {pending ? "Saving…" : purchase ? "Save changes" : "Add purchase"}
        </button>
        {purchase && onDone && (
          <button type="button" onClick={onDone} className={btn.secondary}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

export function PurchaseRow({
  purchase,
  roommates,
  inventory,
  today,
}: {
  purchase: Purchase;
  roommates: Roommate[];
  inventory: InventoryItem[];
  today: string;
}) {
  const tracked = inventory.find((i) => i.id === purchase.inventory_item_id);
  const [editing, setEditing] = useState(false);
  const payer = roommates.find((r) => r.id === purchase.paid_by_roommate_id);

  if (editing) {
    const options = roommates.filter(
      (r) => r.is_active || r.id === purchase.paid_by_roommate_id
    );
    return (
      <li className="py-4">
        <PurchaseForm
          purchase={purchase}
          roommates={options}
          inventory={inventory}
          today={today}
          onDone={() => setEditing(false)}
        />
      </li>
    );
  }

  return (
    <li className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 font-semibold text-stone-900">
          {purchase.item_name}
          {tracked && purchase.quantity !== null && (
            <Badge>+{unitLabel(purchase.quantity, tracked.unit)}</Badge>
          )}
        </p>
        <p className="text-sm text-stone-600">
          {payer ? `${payer.name}${payer.is_active ? "" : " (former)"}` : "Unknown"} paid ·{" "}
          {formatDate(purchase.purchase_date)}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
        <span className="mr-2 text-lg font-bold tabular-nums text-stone-900">
          {formatCents(purchase.cost_cents)}
        </span>
        <button type="button" onClick={() => setEditing(true)} className={btn.subtle}>
          Edit
        </button>
        <ActionButton
          action={() => deletePurchase(purchase.id)}
          confirmMessage={`Delete "${purchase.item_name}"? This can't be undone.`}
          className={btn.danger}
          pendingLabel="Deleting…"
        >
          Delete
        </ActionButton>
      </div>
    </li>
  );
}
