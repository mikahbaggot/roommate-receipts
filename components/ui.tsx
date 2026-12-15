import Link from "next/link";
import type { ReactNode } from "react";
import type { BillStatus, PaymentStatus, StockStatus } from "@/lib/calc";

// Shared Tailwind class strings so every page looks consistent.
export const btn = {
  primary:
    "inline-flex items-center justify-center gap-1.5 rounded-full bg-berry-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-berry-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry-700 disabled:opacity-60",
  secondary:
    "inline-flex items-center justify-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-berry-700 ring-1 ring-berry-200 transition-colors hover:bg-berry-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry-700 disabled:opacity-60",
  subtle:
    "inline-flex items-center justify-center rounded-full px-3 py-1.5 text-sm font-medium text-stone-600 transition-colors hover:bg-berry-50 hover:text-berry-800 disabled:opacity-60",
  danger:
    "inline-flex items-center justify-center rounded-full px-3 py-1.5 text-sm font-medium text-red-700 transition-colors hover:bg-red-50 disabled:opacity-60",
};

export const field = {
  label: "block text-sm font-medium text-stone-700",
  input:
    "mt-1.5 w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-stone-900 outline-none transition-shadow placeholder:text-stone-400 focus:border-berry-400 focus:ring-4 focus:ring-berry-100",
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
      className={`rounded-3xl bg-white p-5 shadow-soft ring-1 ring-berry-100 sm:p-6 ${className}`}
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
        <h1 className="text-2xl font-extrabold tracking-tight text-berry-700 sm:text-3xl">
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
    <div className="rounded-2xl border-2 border-dashed border-berry-200 bg-berry-50 px-6 py-10 text-center">
      <span aria-hidden className="mx-auto mb-3 block size-2.5 rounded-full bg-berry-400" />
      <p className="font-semibold text-berry-700">{title}</p>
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
  highlight = false,
}: {
  label: string;
  value: string;
  note?: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-3xl p-5 shadow-soft ring-1 ${
        highlight ? "bg-berry-100 ring-berry-200" : "bg-white ring-berry-100"
      }`}
    >
      <span aria-hidden className="mb-3 block h-1 w-8 rounded-full bg-berry-400" />
      <p className="text-sm font-medium text-stone-600">{label}</p>
      <p className="mt-1 text-2xl font-extrabold tracking-tight text-berry-700 tabular-nums">
        {value}
      </p>
      {note && <p className="mt-1 text-sm text-stone-600">{note}</p>}
    </div>
  );
}

const statusStyles: Record<BillStatus, { label: string; className: string }> = {
  paid: { label: "✓ Paid", className: "bg-berry-100 text-berry-800" },
  overdue: { label: "! Overdue", className: "bg-red-50 text-red-800 ring-1 ring-red-200" },
  "due-soon": { label: "Due soon", className: "bg-amber-50 text-amber-900 ring-1 ring-amber-200" },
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

const paymentStyles: Record<PaymentStatus, { label: string; className: string }> = {
  paid: { label: "✓ Paid", className: "bg-berry-100 text-berry-800" },
  partial: { label: "Partially paid", className: "bg-white text-berry-700 ring-1 ring-berry-400" },
  unpaid: { label: "Unpaid", className: "bg-stone-100 text-stone-700" },
};

// Overall bill status: Unpaid, Partially paid, or Paid.
export function PaymentBadge({ status }: { status: PaymentStatus }) {
  const s = paymentStyles[status];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.className}`}
    >
      {s.label}
    </span>
  );
}

// Only shown when a bill still needs paying and is overdue or due within a week.
export function DueBadge({ status }: { status: BillStatus }) {
  if (status !== "overdue" && status !== "due-soon") return null;
  return <StatusBadge status={status} />;
}

const stockStyles: Record<StockStatus, { label: string; className: string }> = {
  "in-stock": { label: "In stock", className: "bg-berry-100 text-berry-800" },
  low: { label: "Running low", className: "bg-white text-berry-700 ring-1 ring-berry-400" },
  out: { label: "Out of stock", className: "bg-red-50 text-red-700 ring-1 ring-red-200" },
};

// Inventory status: In stock, Running low, or Out of stock.
export function StockBadge({ status }: { status: StockStatus }) {
  const s = stockStyles[status];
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
    <span className="inline-flex items-center rounded-full bg-berry-50 px-2.5 py-0.5 text-xs font-semibold text-berry-700 ring-1 ring-berry-200">
      {children}
    </span>
  );
}
