"use client";

import { useState } from "react";
import {
  addRoommate,
  renameHousehold,
  setRoommateActive,
  updateRoommate,
} from "@/app/actions";
import { ActionButton, FormError, useActionForm } from "@/components/forms";
import { btn, field } from "@/components/ui";
import type { Contribution } from "@/lib/calc";
import { formatCents } from "@/lib/format";

export function AddRoommateForm() {
  const { onSubmit, error, pending } = useActionForm(addRoommate);
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div>
        <label htmlFor="new-roommate" className={field.label}>
          Name
        </label>
        <input
          id="new-roommate"
          name="name"
          required
          maxLength={60}
          placeholder="e.g. Jordan"
          className={field.input}
        />
      </div>
      <FormError message={error} />
      <button type="submit" disabled={pending} className={`${btn.primary} w-full`}>
        {pending ? "Adding…" : "Add roommate"}
      </button>
    </form>
  );
}

export function HouseholdNameForm({ name }: { name: string }) {
  const [saved, setSaved] = useState(false);
  const { onSubmit, error, pending } = useActionForm(renameHousehold, () => setSaved(true));
  return (
    <form onSubmit={onSubmit} className="space-y-3" onChange={() => setSaved(false)}>
      <div>
        <label htmlFor="household-name" className={field.label}>
          Household name
        </label>
        <input
          id="household-name"
          name="name"
          required
          maxLength={80}
          defaultValue={name}
          key={name}
          className={field.input}
        />
      </div>
      <FormError message={error} />
      <button type="submit" disabled={pending} className={`${btn.secondary} w-full`}>
        {pending ? "Saving…" : saved ? "Saved ✓" : "Save name"}
      </button>
    </form>
  );
}

export function RoommateRow({ contribution }: { contribution: Contribution }) {
  const { roommate, purchaseCents, purchaseCount, billCents, billPaidCents, billCount } = contribution;
  const [editing, setEditing] = useState(false);
  const { onSubmit, error, pending } = useActionForm(
    (formData) => updateRoommate(roommate.id, formData),
    () => setEditing(false)
  );

  if (editing) {
    return (
      <li className="py-3">
        <form onSubmit={onSubmit} className="space-y-2">
          <label htmlFor={`name-${roommate.id}`} className="sr-only">
            Name
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id={`name-${roommate.id}`}
              name="name"
              required
              maxLength={60}
              defaultValue={roommate.name}
              autoFocus
              className={`${field.input} mt-0 sm:flex-1`}
            />
            <div className="flex gap-2">
              <button type="submit" disabled={pending} className={btn.primary}>
                {pending ? "Saving…" : "Save"}
              </button>
              <button type="button" onClick={() => setEditing(false)} className={btn.secondary}>
                Cancel
              </button>
            </div>
          </div>
          <FormError message={error} />
        </form>
      </li>
    );
  }

  return (
    <li className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-3">
        <span
          aria-hidden
          className={`grid size-10 shrink-0 place-items-center rounded-full text-sm font-bold ${
            roommate.is_active ? "bg-berry-100 text-berry-800" : "bg-stone-100 text-stone-500"
          }`}
        >
          {roommate.name.slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="truncate font-semibold text-stone-900">{roommate.name}</p>
          <p className="text-sm text-stone-600">
            <span className="tabular-nums">{formatCents(purchaseCents)}</span> in household
            purchases ({purchaseCount})
          </p>
          <p className="text-sm text-stone-500">
            {billCount === 0 ? (
              "No bill shares yet"
            ) : (
              <>
                Bill shares: <span className="tabular-nums">{formatCents(billCents)}</span> (
                <span className="tabular-nums">{formatCents(billPaidCents)}</span> paid)
              </>
            )}
          </p>
        </div>
      </div>
      <div className="flex gap-1 sm:shrink-0">
        {roommate.is_active ? (
          <>
            <button type="button" onClick={() => setEditing(true)} className={btn.subtle}>
              Edit
            </button>
            <ActionButton
              action={() => setRoommateActive(roommate.id, false)}
              confirmMessage={`Remove ${roommate.name} from the household? Their past bills and purchases will be kept.`}
              className={btn.danger}
              pendingLabel="Removing…"
            >
              Remove
            </ActionButton>
          </>
        ) : (
          <ActionButton
            action={() => setRoommateActive(roommate.id, true)}
            className={btn.secondary}
            pendingLabel="Restoring…"
          >
            Restore
          </ActionButton>
        )}
      </div>
    </li>
  );
}
