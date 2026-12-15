import Link from "next/link";
import ContributionChart from "@/components/ContributionChart";
import RecommendationCard from "@/components/RecommendationCard";
import ShoppingList from "@/components/ShoppingList";
import { Card, DueBadge, EmptyState, PaymentBadge, Stat } from "@/components/ui";
import {
  SPLIT_LABELS,
  billStatus,
  billSummary,
  billsInMonth,
  contributions,
  dueLabel,
  recommendNextBuyer,
  sumCents,
} from "@/lib/calc";
import { loadHouseholdData } from "@/lib/data";
import { formatCents, formatMonth, todayISO } from "@/lib/format";

export default async function DashboardPage() {
  const { household, roommates, bills, purchases, inventory } = await loadHouseholdData();
  const today = todayISO();
  const month = formatMonth(today);

  const monthBills = billsInMonth(bills, today);
  const monthTotal = sumCents(monthBills, (b) => b.amount_cents);
  const monthFullyPaid = monthBills.filter((b) => billSummary(b).status === "paid").length;
  const monthRemaining = sumCents(monthBills.map(billSummary), (s) => s.remainingCents);

  const purchaseTotal = sumCents(purchases, (p) => p.cost_cents);
  const monthPurchases = purchases.filter((p) => p.purchase_date.slice(0, 7) === today.slice(0, 7));

  // Bills not fully paid yet (already sorted by due date).
  const unpaid = bills.filter((b) => billSummary(b).status !== "paid");
  const unpaidTotal = sumCents(unpaid.map(billSummary), (s) => s.remainingCents);
  const upcoming = unpaid.slice(0, 6);

  // Only household purchases count toward whose turn it is (never bills).
  const recommendation = recommendNextBuyer(roommates, purchases);
  // Show current roommates, plus former ones who still have purchases.
  const chartData = contributions(roommates, purchases, []).filter(
    (c) => c.roommate.is_active || c.purchaseCount > 0
  );

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wider text-berry-600">{household.name}</p>
        <h1 className="text-2xl font-extrabold tracking-tight text-berry-700 sm:text-3xl">
          Dashboard
        </h1>
      </div>

      {/* Whose turn it is, next to what needs buying */}
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <RecommendationCard recommendation={recommendation} />
        </div>
        <div className="lg:col-span-2">
          <ShoppingList inventory={inventory} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat
          highlight
          label={`Monthly bills · ${month}`}
          value={formatCents(monthTotal)}
          note={
            monthBills.length === 0
              ? "No bills due this month"
              : `${monthFullyPaid} of ${monthBills.length} fully paid · ${formatCents(monthRemaining)} left`
          }
        />
        <Stat
          label="Household purchases"
          value={formatCents(purchaseTotal)}
          note={`${purchases.length} total · ${formatCents(
            sumCents(monthPurchases, (p) => p.cost_cents)
          )} this month`}
        />
        <Stat
          label="Still unpaid"
          value={formatCents(unpaidTotal)}
          note={
            unpaid.length === 0
              ? "All caught up!"
              : `${unpaid.length} bill${unpaid.length === 1 ? "" : "s"} waiting`
          }
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-berry-700">Upcoming bills</h2>
            <Link href="/bills" className="text-sm font-medium text-berry-700 hover:underline">
              All bills →
            </Link>
          </div>
          {upcoming.length === 0 ? (
            <EmptyState
              title={bills.length === 0 ? "No bills yet" : "Everything is paid"}
              message={
                bills.length === 0
                  ? "Add rent, utilities, Wi-Fi, and subscriptions to track who owes what."
                  : "Nice work. New bills will show up here."
              }
              action={bills.length === 0 ? { href: "/bills", label: "Add a bill" } : undefined}
            />
          ) : (
            <ul className="divide-y divide-berry-100">
              {upcoming.map((bill) => {
                const summary = billSummary(bill);
                return (
                  <li key={bill.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-medium text-stone-900">
                        <span className="truncate">{bill.name}</span>
                        <DueBadge status={billStatus(bill, today)} />
                      </p>
                      <p className="text-sm text-stone-500">
                        {dueLabel(bill, today)} · {SPLIT_LABELS[bill.split_type]}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="font-semibold tabular-nums text-stone-900">
                        {formatCents(summary.remainingCents)}
                        <span className="font-normal text-stone-500"> left</span>
                      </span>
                      <PaymentBadge status={summary.status} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-berry-700">Purchase contributions</h2>
            <Link href="/purchases" className="text-sm font-medium text-berry-700 hover:underline">
              Purchases →
            </Link>
          </div>
          {chartData.length === 0 ? (
            <EmptyState
              title="No roommates yet"
              message="Add the people you live with to see who has chipped in."
              action={{ href: "/roommates", label: "Add roommates" }}
            />
          ) : purchases.length === 0 ? (
            <EmptyState
              title="No purchases yet"
              message="Log toilet paper, dish soap, and other shared supplies to see the chart."
              action={{ href: "/purchases", label: "Log a purchase" }}
            />
          ) : (
            <ContributionChart data={chartData} highlightId={recommendation?.roommate.id} />
          )}
        </Card>
      </div>
    </div>
  );
}
