"use client";

import { useRef, useState } from "react";
import { deletePurchase, savePurchase } from "@/app/actions";
import { ActionButton, FormError, QuickFill, useActionForm } from "@/components/forms";
import { btn, field } from "@/components/ui";
import { centsToInput, formatCents, formatDate } from "@/lib/format";
import type { Purchase, Roommate } from "@/lib/types";

const COMMON_ITEMS = [
  "Toilet paper",
  "Paper towels",
  "Dish soap",
  "Cleaning supplies",
  "Trash bags",
  "Laundry detergent",
];

type Option = { id: string; name: string };

export function PurchaseForm({
  purchase,
  roommates,
  today,
  defaultPayerId,
  onDone,
}: {
  purchase?: Purchase;
  roommates: Option[];
  today: string;
  defaultPayerId?: string;
  onDone?: () => void;
}) {
  const itemRef = useRef<HTMLInputElement>(null);
  const { onSubmit, error, pending } = useActionForm(
    (formData) => savePurchase(purchase?.id ?? null, formData),
    onDone
  );
  const idPrefix = purchase ? `purchase-${purchase.id}` : "new-purchase";

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label htmlFor={`${idPrefix}-item`} className={field.label}>
          Item
        </label>
        <input
          ref={itemRef}
          id={`${idPrefix}-item`}
          name="item_name"
          required
          maxLength={80}
          defaultValue={purchase?.item_name}
          placeholder="e.g. Paper towels"
          className={field.input}
        />
        {!purchase && (
          <QuickFill
            options={COMMON_ITEMS}
            onPick={(value) => {
              if (itemRef.current) itemRef.current.value = value;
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
  today,
}: {
  purchase: Purchase;
  roommates: Roommate[];
  today: string;
}) {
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
          today={today}
          onDone={() => setEditing(false)}
        />
      </li>
    );
  }

  return (
    <li className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="font-semibold text-stone-900">{purchase.item_name}</p>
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
