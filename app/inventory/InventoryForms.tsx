"use client";

import { useState } from "react";
import {
  addInventoryItem,
  adjustInventory,
  deleteInventoryItem,
  savePurchase,
  updateInventoryItem,
} from "@/app/actions";
import { UNIT_SUGGESTIONS } from "@/app/purchases/PurchaseForms";
import { ActionButton, FormError, useActionForm } from "@/components/forms";
import { StockBadge, btn, field } from "@/components/ui";
import { stockPercent, stockStatus, unitLabel } from "@/lib/calc";
import type { InventoryItem } from "@/lib/types";

type Option = { id: string; name: string };

const barColor = { "in-stock": "bg-berry-600", low: "bg-berry-400", out: "bg-berry-200" } as const;

function UnitList() {
  return (
    <datalist id="inventory-units">
      {UNIT_SUGGESTIONS.map((u) => (
        <option key={u} value={u} />
      ))}
    </datalist>
  );
}

// Name, unit, and low-stock number. Shared by "add" and "edit".
function ItemFields({ item, idPrefix }: { item?: InventoryItem; idPrefix: string }) {
  return (
    <>
      <div>
        <label htmlFor={`${idPrefix}-name`} className={field.label}>
          Item name
        </label>
        <input
          id={`${idPrefix}-name`}
          name="name"
          required
          maxLength={60}
          defaultValue={item?.name}
          placeholder="e.g. Toilet paper"
          className={field.input}
        />
      </div>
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
            list="inventory-units"
            defaultValue={item?.unit}
            placeholder="rolls, pods..."
            className={field.input}
          />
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
            defaultValue={item?.low_threshold ?? 2}
            className={field.input}
          />
        </div>
      </div>
      <UnitList />
    </>
  );
}

export function AddItemForm() {
  const { onSubmit, error, pending } = useActionForm(addInventoryItem);
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <ItemFields idPrefix="new-item" />
      <div>
        <label htmlFor="new-item-qty" className={field.label}>
          How many do you have now?
        </label>
        <input
          id="new-item-qty"
          name="quantity"
          required
          inputMode="numeric"
          pattern="[0-9]*"
          placeholder="e.g. 6"
          className={field.input}
        />
      </div>
      <FormError message={error} />
      <button type="submit" disabled={pending} className={`${btn.primary} w-full`}>
        {pending ? "Adding…" : "Start tracking"}
      </button>
    </form>
  );
}

// Restocking = logging a new household purchase for this item. The cost goes
// to the roommate who paid (once), and the count goes up.
function RestockForm({
  item,
  roommates,
  today,
  defaultPayerId,
  onDone,
}: {
  item: InventoryItem;
  roommates: Option[];
  today: string;
  defaultPayerId?: string;
  onDone: () => void;
}) {
  const { onSubmit, error, pending } = useActionForm(
    (formData) => savePurchase(null, formData),
    onDone
  );
  const idPrefix = `restock-${item.id}`;

  if (roommates.length === 0) {
    return <p className="text-sm text-stone-600">Add a roommate first so the purchase has someone who paid.</p>;
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-2xl bg-cream p-4 ring-1 ring-berry-100">
      <p className="text-sm font-semibold text-berry-700">Restock {item.name}</p>
      <input type="hidden" name="item_name" value={item.name} />
      <input type="hidden" name="track_inventory" value="on" />
      <input type="hidden" name="inventory_item_id" value={item.id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${idPrefix}-qty`} className={field.label}>
            How many {item.unit}?
          </label>
          <input
            id={`${idPrefix}-qty`}
            name="quantity"
            required
            inputMode="numeric"
            pattern="[0-9]*"
            placeholder="e.g. 12"
            className={field.input}
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-cost`} className={field.label}>
            Cost ($)
          </label>
          <input
            id={`${idPrefix}-cost`}
            name="cost"
            required
            inputMode="decimal"
            placeholder="0.00"
            className={field.input}
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-who`} className={field.label}>
            Paid by
          </label>
          <select
            id={`${idPrefix}-who`}
            name="paid_by_roommate_id"
            required
            defaultValue={defaultPayerId ?? ""}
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
            defaultValue={today}
            className={field.input}
          />
        </div>
      </div>
      <p className={field.hint}>
        This is saved as a household purchase, so it counts toward whoever paid.
      </p>
      <FormError message={error} />
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className={`${btn.primary} flex-1`}>
          {pending ? "Saving…" : "Restock"}
        </button>
        <button type="button" onClick={onDone} className={btn.secondary}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function EditItemForm({ item, onDone }: { item: InventoryItem; onDone: () => void }) {
  const { onSubmit, error, pending } = useActionForm(
    (formData) => updateInventoryItem(item.id, formData),
    onDone
  );
  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-2xl bg-cream p-4 ring-1 ring-berry-100">
      <ItemFields item={item} idPrefix={`edit-${item.id}`} />
      <FormError message={error} />
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className={`${btn.primary} flex-1`}>
          {pending ? "Saving…" : "Save changes"}
        </button>
        <button type="button" onClick={onDone} className={btn.secondary}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export function InventoryRow({
  item,
  roommates,
  today,
  defaultPayerId,
}: {
  item: InventoryItem;
  roommates: Option[];
  today: string;
  defaultPayerId?: string;
}) {
  const [mode, setMode] = useState<"view" | "restock" | "edit">("view");
  const status = stockStatus(item);
  const percent = stockPercent(item);

  return (
    <li className="py-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-bold text-stone-900">{item.name}</p>
            <StockBadge status={status} />
          </div>
          <p className="mt-0.5 text-sm text-stone-600">
            Running low at {unitLabel(item.low_threshold, item.unit)}
          </p>
        </div>
        <p className="text-right">
          <span className="text-2xl font-extrabold tabular-nums text-berry-700">{item.quantity}</span>{" "}
          <span className="text-sm text-stone-600">{unitLabel(item.quantity, item.unit).replace(/^\d+ /, "")} left</span>
        </p>
      </div>

      <div
        className="mt-3 h-2.5 overflow-hidden rounded-full bg-berry-50 ring-1 ring-inset ring-berry-100"
        role="progressbar"
        aria-label={`${item.name} remaining`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div className={`h-full rounded-full ${barColor[status]}`} style={{ width: `${percent}%` }} />
      </div>

      {mode === "view" ? (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <ActionButton
            action={() => adjustInventory(item.id, -1)}
            disabled={item.quantity === 0}
            className={btn.secondary}
            pendingLabel="Saving…"
          >
            <span aria-hidden>−</span> Used one<span className="sr-only"> {item.name}</span>
          </ActionButton>
          <ActionButton
            action={() => adjustInventory(item.id, 1)}
            className={btn.subtle}
            pendingLabel="Saving…"
          >
            <span aria-hidden>+</span> Add one<span className="sr-only"> {item.name} (fix count)</span>
          </ActionButton>
          <button type="button" onClick={() => setMode("restock")} className={btn.primary}>
            Restock<span className="sr-only"> {item.name}</span>
          </button>
          <button type="button" onClick={() => setMode("edit")} className={btn.subtle}>
            Edit<span className="sr-only"> {item.name}</span>
          </button>
          <ActionButton
            action={() => deleteInventoryItem(item.id)}
            confirmMessage={`Stop tracking "${item.name}"? Its purchases and costs are kept.`}
            className={btn.danger}
            pendingLabel="Removing…"
          >
            Delete<span className="sr-only"> {item.name}</span>
          </ActionButton>
        </div>
      ) : (
        <div className="mt-4">
          {mode === "restock" ? (
            <RestockForm
              item={item}
              roommates={roommates}
              today={today}
              defaultPayerId={defaultPayerId}
              onDone={() => setMode("view")}
            />
          ) : (
            <EditItemForm item={item} onDone={() => setMode("view")} />
          )}
        </div>
      )}
    </li>
  );
}
