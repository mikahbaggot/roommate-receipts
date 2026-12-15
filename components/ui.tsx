import Link from "next/link";
import type { ReactNode } from "react";
import type { BillStatus } from "@/lib/calc";

// Shared Tailwind class strings so every page looks consistent.
export const btn = {
  primary:
    "inline-flex items-center justify-center gap-1.5 rounded-lg bg-sage-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-sage-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage-600 disabled:opacity-60",
  secondary:
    "inline-flex items-center justify-center gap-1.5 rounded-lg bg-white px-3 py-2 text-sm font-medium text-stone-700 ring-1 ring-stone-300 hover:bg-stone-50 disabled:opacity-60",
  subtle:
    "inline-flex items-center justify-center rounded-md px-2.5 py-1.5 text-sm font-medium text-stone-600 hover:bg-stone-100 hover:text-stone-900 disabled:opacity-60",
  danger:
    "inline-flex items-center justify-center rounded-md px-2.5 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60",
};

export const field = {
  label: "block text-sm font-medium text-stone-700",
  input:
    "mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-stone-900 outline-none placeholder:text-stone-400 focus:border-sage-500 focus:ring-2 focus:ring-sage-200",
  hint: "mt-1 text-xs text-stone-500",
};

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200 sm:p-6 ${className}`}
    >
      {children}
    </section>
  );
}

export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
          {title}
        </h1>
        {description && <p className="mt-1 text-stone-600">{description}</p>}
      </div>
      {children}
    </div>
  );
}

export function EmptyState({
  title,
  message,
  action,
}: {
  title: string;
  message: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="rounded-xl border-2 border-dashed border-sage-200 bg-sage-50/60 px-6 py-10 text-center">
      <p className="font-semibold text-sage-800">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-stone-600">{message}</p>
      {action && (
        <Link href={action.href} className={`${btn.primary} mt-4`}>
          {action.label}
        </Link>
      )}
    </div>
  );
}

export function Stat({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200">
      <p className="text-sm font-medium text-stone-500">{label}</p>
      <p className="mt-1 text-2xl font-bold tracking-tight text-stone-900 tabular-nums">
        {value}
      </p>
      {note && <p className="mt-1 text-sm text-stone-500">{note}</p>}
    </div>
  );
}

const statusStyles: Record<BillStatus, { label: string; className: string }> = {
  paid: { label: "Paid", className: "bg-sage-100 text-sage-800" },
  overdue: { label: "Overdue", className: "bg-red-100 text-red-800" },
  "due-soon": { label: "Due soon", className: "bg-amber-100 text-amber-900" },
  upcoming: { label: "Unpaid", className: "bg-stone-100 text-stone-700" },
};

export function StatusBadge({ status }: { status: BillStatus }) {
  const s = statusStyles[status];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.className}`}
    >
      {s.label}
    </span>
  );
}

export function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full bg-cream-dark px-2.5 py-0.5 text-xs font-medium text-stone-700">
      {children}
    </span>
  );
}
