import Link from "next/link";
import type { ReactNode } from "react";
import type { Recommendation } from "@/lib/calc";
import { formatCents } from "@/lib/format";

// Burgundy card with soft pink circles in the corner. Shared by both states.
function Shell({ children, label }: { children: ReactNode; label: string }) {
  return (
    <section
      aria-label={label}
      className="relative overflow-hidden rounded-3xl bg-berry-700 p-6 text-white shadow-soft sm:p-8"
    >
      {/* Decorative background shapes */}
      <span
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full bg-berry-400/25"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute -bottom-24 right-24 size-48 rounded-full bg-berry-600/60"
      />
      <div className="relative">{children}</div>
    </section>
  );
}

function Eyebrow() {
  return (
    <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-berry-50 ring-1 ring-white/20">
      <span aria-hidden className="size-1.5 rounded-full bg-berry-300" />
      Whose turn is it?
    </p>
  );
}

// The "whose turn is it?" card used on the Dashboard and Purchases page.
export default function RecommendationCard({
  recommendation,
  compact = false,
}: {
  recommendation: Recommendation | null;
  compact?: boolean;
}) {
  if (!recommendation) {
    return (
      <Shell label="Next household purchase">
        <Eyebrow />
        <p className="mt-4 text-2xl font-extrabold tracking-tight">
          Add roommates to see whose turn it is
        </p>
        <p className="mt-2 max-w-xl text-berry-100">
          Once your roommates are added, we&apos;ll tell you who should buy the
          next household essential.
        </p>
        <Link
          href="/roommates"
          className="mt-5 inline-flex items-center rounded-full bg-white px-5 py-2.5 text-sm font-bold text-berry-700 shadow-sm transition-colors hover:bg-berry-50"
        >
          Add roommates
        </Link>
      </Shell>
    );
  }

  const { roommate, reason, standings } = recommendation;

  return (
    <Shell label="Next household purchase">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <span
          aria-hidden
          className={`grid shrink-0 place-items-center rounded-full bg-berry-100 font-extrabold text-berry-700 ring-4 ring-white/25 ${
            compact ? "size-14 text-2xl" : "size-16 text-3xl sm:size-20 sm:text-4xl"
          }`}
        >
          {roommate.name.slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0">
          <Eyebrow />
          <p
            className={`mt-3 font-extrabold tracking-tight ${
              compact ? "text-2xl sm:text-3xl" : "text-3xl sm:text-4xl"
            }`}
          >
            It&apos;s {roommate.name}&apos;s turn to buy
          </p>
          <p className="mt-2 max-w-2xl leading-relaxed text-berry-50">{reason}</p>
        </div>
      </div>

      {!compact && standings.length > 1 && (
        <ol className="mt-6 flex flex-wrap gap-2 text-sm" aria-label="Purchase standings">
          {standings.map((c, i) => (
            <li
              key={c.roommate.id}
              className={`rounded-full px-3.5 py-1.5 ${
                i === 0
                  ? "bg-white font-bold text-berry-700"
                  : "bg-white/10 text-berry-50 ring-1 ring-white/20"
              }`}
            >
              {i + 1}. {c.roommate.name} · {formatCents(c.purchaseCents)}
            </li>
          ))}
        </ol>
      )}
      <p className="mt-5 text-xs text-berry-100">
        Based on household purchases by current roommates. Monthly bills
        don&apos;t count toward this.
      </p>
    </Shell>
  );
}
