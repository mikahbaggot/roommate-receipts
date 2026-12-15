import Link from "next/link";
import type { Recommendation } from "@/lib/calc";
import { formatCents } from "@/lib/format";
import { btn } from "./ui";

// The big "whose turn is it?" card used on the Dashboard and Purchases page.
export default function RecommendationCard({
  recommendation,
  compact = false,
}: {
  recommendation: Recommendation | null;
  compact?: boolean;
}) {
  if (!recommendation) {
    return (
      <section className="rounded-2xl bg-sage-700 p-6 text-white shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-wide text-sage-100">
          Next household purchase
        </p>
        <p className="mt-2 text-xl font-bold">Add roommates to get a recommendation</p>
        <p className="mt-1 text-sage-100">
          Once your roommates are added, we&apos;ll tell you whose turn it is to
          buy the next household essential.
        </p>
        <Link href="/roommates" className={`${btn.secondary} mt-4`}>
          Add roommates
        </Link>
      </section>
    );
  }

  const { roommate, reason, standings } = recommendation;

  return (
    <section
      aria-label="Next household purchase"
      className="rounded-2xl bg-sage-700 p-6 text-white shadow-sm sm:p-7"
    >
      <p className="text-sm font-semibold uppercase tracking-wide text-sage-100">
        Next household purchase
      </p>
      <p className={`mt-2 font-bold tracking-tight ${compact ? "text-2xl" : "text-3xl sm:text-4xl"}`}>
        It&apos;s {roommate.name}&apos;s turn to buy
      </p>
      <p className="mt-2 max-w-2xl text-sage-50">{reason}</p>

      {!compact && standings.length > 1 && (
        <ol className="mt-5 flex flex-wrap gap-2 text-sm">
          {standings.map((c, i) => (
            <li
              key={c.roommate.id}
              className={`rounded-full px-3 py-1 ${
                i === 0 ? "bg-white font-semibold text-sage-800" : "bg-sage-600 text-sage-50"
              }`}
            >
              {i + 1}. {c.roommate.name} · {formatCents(c.purchaseCents)}
            </li>
          ))}
        </ol>
      )}
      <p className="mt-4 text-xs text-sage-200">
        Based on household purchases by current roommates. Monthly bills
        don&apos;t count toward this.
      </p>
    </section>
  );
}
