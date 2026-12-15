"use client";

import { useRef, useState } from "react";
import { deleteBill, saveBill, setBillPaid } from "@/app/actions";
import { ActionButton, FormError, QuickFill, useActionForm } from "@/components/forms";
import { Badge, StatusBadge, btn, field } from "@/components/ui";
import { billStatus, dueLabel, shareLabel } from "@/lib/calc";
import { centsToInput, formatCents } from "@/lib/format";
import type { Bill, Roommate } from "@/lib/types";

const COMMON_BILLS = ["Rent", "Electricity", "Water", "Wi-Fi", "Ring subscription", "Netflix"];

type Option = { id: string; name: string };

export function BillForm({
  bill,
  roommates,
  today,
  onDone,
}: {
  bill?: Bill;
  roommates: Option[];
  today: string;
  onDone?: () => void;
}) {
  const nameRef = useRef<HTMLInputElement>(null);
  const { onSubmit, error, pending } = useActionForm(
    (formData) => saveBill(bill?.id ?? null, formData),
    onDone
  );
  const idPrefix = bill ? `bill-${bill.id}` : "new-bill";

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label htmlFor={`${idPrefix}-name`} className={field.label}>
          Bill name
        </label>
        <input
          ref={nameRef}
          id={`${idPrefix}-name`}
          name="name"
          required
          maxLength={80}
          defaultValue={bill?.name}
          placeholder="e.g. Electricity"
          className={field.input}
        />
        {!bill && (
          <QuickFill
            options={COMMON_BILLS}
            onPick={(value) => {
              if (nameRef.current) nameRef.current.value = value;
            }}
          />
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${idPrefix}-amount`} className={field.label}>
            Amount ($)
          </label>
          <input
            id={`${idPrefix}-amount`}
            name="amount"
            required
            inputMode="decimal"
            defaultValue={bill ? centsToInput(bill.amount_cents) : undefined}
            placeholder="0.00"
            className={field.input}
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-due`} className={field.label}>
            Due date
          </label>
          <input
            id={`${idPrefix}-due`}
            name="due_date"
            type="date"
            required
            defaultValue={bill?.due_date ?? today}
            className={field.input}
          />
        </div>
      </div>

      <div>
        <label htmlFor={`${idPrefix}-who`} className={field.label}>
          Responsible roommate
        </label>
        <select
          id={`${idPrefix}-who`}
          name="responsible_roommate_id"
          defaultValue={bill?.responsible_roommate_id ?? ""}
          className={field.input}
        >
          <option value="">Not assigned</option>
          {roommates.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
        <p className={field.hint}>The person who pays the company. Everyone else owes them a share.</p>
      </div>

      <label className="flex items-start gap-2.5 text-sm text-stone-700">
        <input
          type="checkbox"
          name="is_recurring"
          defaultChecked={bill?.is_recurring ?? false}
          className="mt-0.5 size-4 accent-berry-700"
        />
        <span>
          <span className="font-medium">Repeats every month</span>
          <span className="block text-stone-500">
            When you mark it paid, next month&apos;s bill is added automatically.
          </span>
        </span>
      </label>

      <FormError message={error} />
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className={`${btn.primary} flex-1`}>
          {pending ? "Saving…" : bill ? "Save changes" : "Add bill"}
        </button>
        {bill && onDone && (
          <button type="button" onClick={onDone} className={btn.secondary}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

export function BillRow({
  bill,
  roommates,
  activeCount,
  today,
}: {
  bill: Bill;
  roommates: Roommate[];
  activeCount: number;
  today: string;
}) {
  const [editing, setEditing] = useState(false);
  const responsible = roommates.find((r) => r.id === bill.responsible_roommate_id);
  const status = billStatus(bill, today);

  if (editing) {
    // Current roommates, plus whoever is already assigned (even if they moved out).
    const options = roommates.filter(
      (r) => r.is_active || r.id === bill.responsible_roommate_id
    );
    return (
      <li className="py-4">
        <BillForm bill={bill} roommates={options} today={today} onDone={() => setEditing(false)} />
      </li>
    );
  }

  return (
    <li className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold text-stone-900">{bill.name}</p>
          <StatusBadge status={status} />
          {bill.is_recurring && <Badge>Monthly</Badge>}
        </div>
        <p className={`mt-0.5 text-sm ${status === "overdue" ? "text-red-700" : "text-stone-600"}`}>
          {dueLabel(bill, today)}
        </p>
        <p className="text-sm text-stone-500">
          {responsible
            ? `${responsible.name}${responsible.is_active ? "" : " (former)"} pays`
            : "No one assigned"}{" "}
          · {shareLabel(bill.amount_cents, activeCount)}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
        <span className="mr-2 text-lg font-bold tabular-nums text-stone-900">
          {formatCents(bill.amount_cents)}
        </span>
        <ActionButton
          action={() => setBillPaid(bill.id, !bill.is_paid)}
          className={bill.is_paid ? btn.secondary : btn.primary}
          pendingLabel="Saving…"
        >
          {bill.is_paid ? "Mark unpaid" : "Mark paid"}
        </ActionButton>
        <button type="button" onClick={() => setEditing(true)} className={btn.subtle}>
          Edit
        </button>
        <ActionButton
          action={() => deleteBill(bill.id)}
          confirmMessage={`Delete "${bill.name}"? This can't be undone.`}
          className={btn.danger}
          pendingLabel="Deleting…"
        >
          Delete
        </ActionButton>
      </div>
    </li>
  );
}
