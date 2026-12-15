import type { Contribution } from "@/lib/calc";
import { formatCents } from "@/lib/format";

// A simple horizontal bar chart of how much each roommate has spent on
// household purchases. Plain HTML + CSS, so there's no chart library to load.
export default function ContributionChart({
  data,
  highlightId,
}: {
  data: Contribution[];
  highlightId?: string;
}) {
  const max = Math.max(...data.map((d) => d.purchaseCents), 1);
  const total = data.reduce((sum, d) => sum + d.purchaseCents, 0);
  const sorted = [...data].sort((a, b) => b.purchaseCents - a.purchaseCents);

  return (
    <ul className="space-y-4" aria-label="Household purchase contributions by roommate">
      {sorted.map((d) => {
        const percentOfMax = (d.purchaseCents / max) * 100;
        const share = total > 0 ? Math.round((d.purchaseCents / total) * 100) : 0;
        const highlighted = d.roommate.id === highlightId;
        return (
          <li key={d.roommate.id}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="font-semibold text-stone-800">
                {d.roommate.name}
                {!d.roommate.is_active && (
                  <span className="ml-1 font-normal text-stone-500">(former)</span>
                )}
                {highlighted && (
                  <span className="ml-2 rounded-full bg-berry-700 px-2 py-0.5 text-xs font-bold text-white">
                    Next up
                  </span>
                )}
              </span>
              <span className="tabular-nums text-stone-600">
                {formatCents(d.purchaseCents)}
                <span className="ml-1 text-stone-500">· {share}%</span>
              </span>
            </div>
            <div className="mt-2 h-3.5 overflow-hidden rounded-full bg-berry-50 ring-1 ring-inset ring-berry-100">
              <div
                className={`h-full rounded-full ${highlighted ? "bg-berry-700" : "bg-berry-400 ring-1 ring-inset ring-berry-500"}`}
                style={{ width: `${Math.max(percentOfMax, d.purchaseCents > 0 ? 2 : 0)}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
