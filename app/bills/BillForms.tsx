"use client";

import { useRef, useState } from "react";
import { deleteBill, saveBill, setBillPaid, setSharePaid } from "@/app/actions";
import { ActionButton, FormError, QuickFill, useActionForm } from "@/components/forms";
import { Badge, DueBadge, PaymentBadge, btn, field } from "@/components/ui";
import { SPLIT_LABELS, billStatus, billSummary, dueLabel, splitEvenly } from "@/lib/calc";
import { centsToInput, formatCents, parseMoneyToCents } from "@/lib/format";
import type { BillWithShares, Roommate, SplitType } from "@/lib/types";

const COMMON_BILLS = ["Rent", "Electricity", "Water", "Wi-Fi", "Ring subscription", "Netflix"];

// Roommates the form can choose from, in the order they joined.
type Option = { id: string; name: string; is_active: boolean };

const SPLIT_CHOICES: { value: SplitType; title: string; description: string }[] = [
  { value: "equal", title: "Split equally", description: "Divide it evenly between the roommates you pick." },
  { value: "custom", title: "Custom split", description: "Type in how much each roommate owes." },
  { value: "individual", title: "One person pays", description: "One roommate covers the whole bill." },
];

const smallPrimary =
  "inline-flex items-center justify-center rounded-full bg-berry-700 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-berry-800 disabled:opacity-60";
const smallSubtle =
  "inline-flex items-center justify-center rounded-full px-3 py-1 text-xs font-semibold text-stone-600 ring-1 ring-stone-200 transition-colors hover:bg-berry-50 hover:text-berry-800 disabled:opacity-60";

function nameLabel(option: { name: string; is_active: boolean }) {
  return option.is_active ? option.name : `${option.name} (former)`;
}

export function BillForm({
  bill,
  roommates,
  today,
  onDone,
}: {
  bill?: BillWithShares;
  roommates: Option[];
  today: string;
  onDone?: () => void;
}) {
  const nameRef = useRef<HTMLInputElement>(null);
  const idPrefix = bill ? `bill-${bill.id}` : "new-bill";
  const activeIds = roommates.filter((r) => r.is_active).map((r) => r.id);

  // Starting values: the bill's current setup when editing, sensible defaults when adding.
  const initial = {
    amount: bill ? centsToInput(bill.amount_cents) : "",
    splitType: bill?.split_type ?? ("equal" as SplitType),
    equalIds:
      bill?.split_type === "equal" && bill.shares.length > 0
        ? bill.shares.map((s) => s.roommate_id)
        : activeIds,
    custom:
      bill?.split_type === "custom"
        ? Object.fromEntries(bill.shares.map((s) => [s.roommate_id, centsToInput(s.amount_cents)]))
        : ({} as Record<string, string>),
    individualId:
      bill?.split_type === "individual"
        ? (bill.shares[0]?.roommate_id ?? bill.responsible_roommate_id ?? "")
        : "",
  };

  const [amountText, setAmountText] = useState(initial.amount);
  const [splitType, setSplitType] = useState<SplitType>(initial.splitType);
  const [equalIds, setEqualIds] = useState<string[]>(initial.equalIds);
  const [custom, setCustom] = useState<Record<string, string>>(initial.custom);
  const [individualId, setIndividualId] = useState(initial.individualId);

  const { onSubmit, error, pending } = useActionForm(
    (formData) => saveBill(bill?.id ?? null, formData),
    () => {
      // Clear the "add" form for the next bill.
      setAmountText(initial.amount);
      setSplitType(initial.splitType);
      setEqualIds(initial.equalIds);
      setCustom(initial.custom);
      setIndividualId(initial.individualId);
      onDone?.();
    }
  );

  const amountCents = parseMoneyToCents(amountText);
  const validAmount = amountCents !== null && amountCents > 0 ? amountCents : null;

  // Live preview for "Split equally" (same rounding as the database).
  const equalSelected = roommates.filter((r) => equalIds.includes(r.id));
  const equalShares = validAmount ? splitEvenly(validAmount, equalSelected.length) : [];

  // Running total for "Custom split".
  const customSum = roommates.reduce((sum, r) => sum + (parseMoneyToCents(custom[r.id] ?? "") ?? 0), 0);
  const customDiff = validAmount !== null ? validAmount - customSum : null;

  function fillCustomEvenly() {
    if (!validAmount) return;
    const people = roommates.filter((r) => r.is_active);
    const shares = splitEvenly(validAmount, people.length);
    setCustom(Object.fromEntries(people.map((r, i) => [r.id, centsToInput(shares[i])])));
  }

  if (roommates.length === 0) {
    return (
      <p className="rounded-2xl bg-berry-50 p-4 text-sm text-stone-700 ring-1 ring-berry-100">
        Add at least one roommate before adding bills.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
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
            Total amount ($)
          </label>
          <input
            id={`${idPrefix}-amount`}
            name="amount"
            required
            inputMode="decimal"
            value={amountText}
            onChange={(e) => setAmountText(e.target.value)}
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

      <fieldset>
        <legend className={field.label}>How is it paid?</legend>
        <div className="mt-2 grid gap-2">
          {SPLIT_CHOICES.map((choice) => {
            const checked = splitType === choice.value;
            return (
              <label
                key={choice.value}
                className={`flex cursor-pointer items-start gap-3 rounded-2xl p-3 ring-1 transition-colors ${
                  checked ? "bg-berry-50 ring-2 ring-berry-700" : "bg-white ring-stone-200 hover:bg-berry-50"
                }`}
              >
                <input
                  type="radio"
                  name="split_type"
                  value={choice.value}
                  checked={checked}
                  onChange={() => setSplitType(choice.value)}
                  className="mt-1 size-4 accent-berry-700"
                />
                <span>
                  <span className="block text-sm font-semibold text-berry-800">{choice.title}</span>
                  <span className="block text-xs text-stone-600">{choice.description}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {splitType === "equal" && (
        <fieldset className="rounded-2xl bg-cream p-4 ring-1 ring-berry-100">
          <legend className="sr-only">Roommates splitting this bill</legend>
          <p className="text-sm font-medium text-stone-700">Split between</p>
          <ul className="mt-2 space-y-1.5">
            {roommates.map((r) => {
              const index = equalSelected.findIndex((s) => s.id === r.id);
              const checked = index !== -1;
              return (
                <li key={r.id}>
                  <label className="flex items-center justify-between gap-3 rounded-xl px-2 py-1.5 hover:bg-white">
                    <span className="flex items-center gap-2.5 text-sm text-stone-800">
                      <input
                        type="checkbox"
                        name="equal_roommate_ids"
                        value={r.id}
                        checked={checked}
                        onChange={(e) =>
                          setEqualIds((ids) =>
                            e.target.checked ? [...ids, r.id] : ids.filter((id) => id !== r.id)
                          )
                        }
                        className="size-4 accent-berry-700"
                      />
                      {nameLabel(r)}
                    </span>
                    <span className="text-sm font-semibold tabular-nums text-berry-700">
                      {checked && validAmount ? formatCents(equalShares[index]) : "—"}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          <p className={field.hint}>
            {equalSelected.length === 0
              ? "Pick at least one roommate."
              : validAmount
                ? `${formatCents(validAmount)} ÷ ${equalSelected.length} roommate${equalSelected.length === 1 ? "" : "s"}`
                : "Enter the total amount to see each share."}
          </p>
        </fieldset>
      )}

      {splitType === "custom" && (
        <fieldset className="rounded-2xl bg-cream p-4 ring-1 ring-berry-100">
          <legend className="sr-only">Amount each roommate owes</legend>
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-stone-700">Amount each roommate owes</p>
            <button
              type="button"
              onClick={fillCustomEvenly}
              disabled={!validAmount}
              className="whitespace-nowrap text-xs font-semibold text-berry-700 hover:underline disabled:opacity-50"
            >
              Fill in evenly
            </button>
          </div>
          <ul className="mt-2 space-y-2">
            {roommates.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3">
                <label htmlFor={`${idPrefix}-custom-${r.id}`} className="text-sm text-stone-800">
                  {nameLabel(r)}
                </label>
                <input
                  id={`${idPrefix}-custom-${r.id}`}
                  name={`custom_${r.id}`}
                  inputMode="decimal"
                  placeholder="0.00"
                  value={custom[r.id] ?? ""}
                  onChange={(e) => setCustom((c) => ({ ...c, [r.id]: e.target.value }))}
                  className={`${field.input} mt-0 w-28 text-right`}
                />
              </li>
            ))}
          </ul>
          <p
            aria-live="polite"
            className={`mt-3 text-sm font-medium ${
              customDiff === 0 ? "text-berry-700" : "text-red-700"
            }`}
          >
            {customDiff === null
              ? "Enter the total amount first."
              : customDiff === 0
                ? `✓ Adds up to ${formatCents(customSum)}`
                : customDiff > 0
                  ? `${formatCents(customSum)} assigned · ${formatCents(customDiff)} left to assign`
                  : `${formatCents(customSum)} assigned · ${formatCents(-customDiff)} too much`}
          </p>
        </fieldset>
      )}

      {splitType === "individual" && (
        <div className="rounded-2xl bg-cream p-4 ring-1 ring-berry-100">
          <label htmlFor={`${idPrefix}-individual`} className={field.label}>
            Who covers the whole bill?
          </label>
          <select
            id={`${idPrefix}-individual`}
            name="individual_roommate_id"
            value={individualId}
            onChange={(e) => setIndividualId(e.target.value)}
            className={field.input}
          >
            <option value="">Choose a roommate</option>
            {roommates.map((r) => (
              <option key={r.id} value={r.id}>
                {nameLabel(r)}
              </option>
            ))}
          </select>
          {individualId && validAmount && (
            <p className={field.hint}>
              {roommates.find((r) => r.id === individualId)?.name} owes {formatCents(validAmount)}.
            </p>
          )}
        </div>
      )}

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
            Once everyone has paid, next month&apos;s bill is added with everyone unpaid.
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
  today,
}: {
  bill: BillWithShares;
  roommates: Roommate[];
  today: string;
}) {
  const [editing, setEditing] = useState(false);
  const byId = new Map(roommates.map((r) => [r.id, r]));
  const summary = billSummary(bill);
  const due = billStatus(bill, today);
  const percentPaid = summary.totalCents > 0 ? (summary.paidCents / summary.totalCents) * 100 : 0;

  if (editing) {
    // Current roommates, plus anyone already on this bill (even if they moved out).
    const onBill = new Set(bill.shares.map((s) => s.roommate_id));
    const options = roommates
      .filter((r) => r.is_active || onBill.has(r.id))
      .map((r) => ({ id: r.id, name: r.name, is_active: r.is_active }));
    return (
      <li className="py-5">
        <p className="mb-3 text-sm font-semibold text-berry-700">Editing {bill.name}</p>
        <BillForm bill={bill} roommates={options} today={today} onDone={() => setEditing(false)} />
      </li>
    );
  }

  return (
    <li className="py-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-bold text-stone-900">{bill.name}</p>
            <PaymentBadge status={summary.status} />
            <DueBadge status={due} />
            {bill.is_recurring && <Badge>Monthly</Badge>}
          </div>
          <p className={`mt-0.5 text-sm ${due === "overdue" ? "text-red-700" : "text-stone-600"}`}>
            {dueLabel(bill, today)} · {SPLIT_LABELS[bill.split_type]}
          </p>
        </div>
        <p className="text-xl font-extrabold tabular-nums text-berry-700">
          {formatCents(bill.amount_cents)}
        </p>
      </div>

      {/* Total / paid / remaining */}
      <dl className="mt-3 grid grid-cols-3 gap-2 rounded-2xl bg-cream p-3 text-center ring-1 ring-berry-100">
        <div>
          <dt className="text-xs font-medium text-stone-600">Total</dt>
          <dd className="font-bold tabular-nums text-stone-900">{formatCents(summary.totalCents)}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-stone-600">Paid</dt>
          <dd className="font-bold tabular-nums text-berry-700">{formatCents(summary.paidCents)}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-stone-600">Remaining</dt>
          <dd className="font-bold tabular-nums text-stone-900">{formatCents(summary.remainingCents)}</dd>
        </div>
      </dl>
      <div
        className="mt-2 h-2 overflow-hidden rounded-full bg-berry-50 ring-1 ring-inset ring-berry-100"
        role="progressbar"
        aria-label={`${bill.name} paid`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percentPaid)}
      >
        <div className="h-full rounded-full bg-berry-400" style={{ width: `${percentPaid}%` }} />
      </div>

      {/* Each roommate's share */}
      {bill.shares.length === 0 ? (
        <p className="mt-3 rounded-xl bg-berry-50 px-3 py-2 text-sm text-stone-700">
          No one is assigned to this bill yet. Click Edit to choose who pays.
        </p>
      ) : (
        <ul className="mt-3 space-y-1.5" aria-label={`Who owes what for ${bill.name}`}>
          {bill.shares.map((share) => {
            const person = byId.get(share.roommate_id);
            const name = person ? nameLabel(person) : "Unknown roommate";
            return (
              <li
                key={share.id}
                className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl px-2 py-1.5 hover:bg-cream"
              >
                <span className="flex min-w-0 flex-1 basis-28 items-center gap-2.5">
                  <span
                    aria-hidden
                    className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold ${
                      share.is_paid ? "bg-berry-700 text-white" : "bg-berry-100 text-berry-700"
                    }`}
                  >
                    {share.is_paid ? "✓" : (person?.name ?? "?").slice(0, 1).toUpperCase()}
                  </span>
                  <span className="truncate text-sm text-stone-800">{name}</span>
                </span>
                <span className="ml-auto flex shrink-0 items-center gap-2">
                  <span className="text-sm font-semibold tabular-nums text-stone-900">
                    {formatCents(share.amount_cents)}
                  </span>
                  <span
                    className={`w-14 text-center text-xs font-semibold ${
                      share.is_paid ? "text-berry-700" : "text-stone-500"
                    }`}
                  >
                    {share.is_paid ? "Paid" : "Unpaid"}
                  </span>
                  <ActionButton
                    action={() => setSharePaid(share.id, !share.is_paid)}
                    className={share.is_paid ? smallSubtle : smallPrimary}
                    pendingLabel="…"
                  >
                    <span className="sr-only">{name}: </span>
                    {share.is_paid ? "Undo" : "Mark paid"}
                  </ActionButton>
                </span>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <ActionButton
          action={() => setBillPaid(bill.id, summary.status !== "paid")}
          className={btn.secondary}
          pendingLabel="Saving…"
        >
          {summary.status === "paid" ? "Mark all unpaid" : "Mark all paid"}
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
