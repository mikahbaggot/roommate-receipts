"use client";

import { useState, useTransition, type FormEvent } from "react";
import type { ActionResult } from "@/lib/types";
import { btn } from "./ui";

// Submits a form to a Server Action, shows its error message, and clears
// the form when it succeeds.
export function useActionForm(
  action: (formData: FormData) => Promise<ActionResult>,
  onSuccess?: () => void
) {
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setError("");
    startTransition(async () => {
      const result = await action(formData);
      if (result.ok) {
        form.reset();
        onSuccess?.();
      } else {
        setError(result.error);
      }
    });
  }

  return { onSubmit, error, pending };
}

export function FormError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800 ring-1 ring-red-200"
    >
      {message}
    </p>
  );
}

// A button that runs a Server Action, optionally asking "Are you sure?" first.
export function ActionButton({
  action,
  confirmMessage,
  className = btn.subtle,
  pendingLabel,
  disabled = false,
  children,
}: {
  action: () => Promise<ActionResult>;
  disabled?: boolean;
  confirmMessage?: string;
  className?: string;
  pendingLabel?: string;
  children: React.ReactNode;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending || disabled}
      className={className}
      onClick={() => {
        if (confirmMessage && !window.confirm(confirmMessage)) return;
        startTransition(async () => {
          const result = await action();
          if (!result.ok) window.alert(result.error);
        });
      }}
    >
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  );
}

// Quick-fill buttons, e.g. "Rent", "Wi-Fi", that type a name into a field.
export function QuickFill({
  options,
  onPick,
}: {
  options: string[];
  onPick: (value: string) => void;
}) {
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => onPick(option)}
          className="rounded-full bg-berry-50 px-2.5 py-1 text-xs font-medium text-berry-800 ring-1 ring-berry-200 hover:bg-berry-100"
        >
          {option}
        </button>
      ))}
    </div>
  );
}
