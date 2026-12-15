import type { Metadata } from "next";
import { Card, EmptyState, PageHeader, Stat } from "@/components/ui";
import { billSummary, billsInMonth, sumCents } from "@/lib/calc";
import { loadHouseholdData } from "@/lib/data";
import { formatCents, formatMonth, todayISO } from "@/lib/format";
import { BillForm, BillRow } from "./BillForms";

export const metadata: Metadata = { title: "Monthly Bills" };

export default async function BillsPage() {
  const { roommates, bills } = await loadHouseholdData();
  const today = todayISO();
  const month = formatMonth(today);
  const active = roommates.filter((r) => r.is_active);

  const monthBills = billsInMonth(bills, today);
  const monthSummaries = monthBills.map(billSummary);
  const monthTotal = sumCents(monthSummaries, (s) => s.totalCents);
  const monthPaid = sumCents(monthSummaries, (s) => s.paidCents);
  const monthRemaining = sumCents(monthSummaries, (s) => s.remainingCents);

  const needsPayment = bills.filter((b) => billSummary(b).status !== "paid");
  const owedAllMonths = sumCents(needsPayment.map(billSummary), (s) => s.remainingCents);
  // Most recently due first for paid bills.
  const paid = bills.filter((b) => billSummary(b).status === "paid").reverse();

  // What each roommate owes for this month's bills.
  const monthShares = monthBills.flatMap((b) => b.shares);
  const perRoommate = roommates
    .map((r) => {
      const mine = monthShares.filter((s) => s.roommate_id === r.id);
      const owes = sumCents(mine, (s) => s.amount_cents);
      const paidCents = sumCents(mine.filter((s) => s.is_paid), (s) => s.amount_cents);
      return { roommate: r, owes, paid: paidCents, left: owes - paidCents, count: mine.length };
    })
    .filter((x) => x.roommate.is_active || x.count > 0);

  const formRoommates = active.map((r) => ({ id: r.id, name: r.name, is_active: true }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Monthly Bills"
        description="Rent, utilities, and subscriptions. Split them equally, by custom amounts, or have one person cover a bill."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat
          highlight
          label={`Bills due in ${month}`}
          value={formatCents(monthTotal)}
          note={`${monthBills.length} bill${monthBills.length === 1 ? "" : "s"}`}
        />
        <Stat
          label={`Paid so far in ${month}`}
          value={formatCents(monthPaid)}
          note={`${formatCents(monthRemaining)} still to pay this month`}
        />
        <Stat
          label="Still owed (all months)"
          value={formatCents(owedAllMonths)}
          note={`${needsPayment.length} bill${needsPayment.length === 1 ? "" : "s"} not fully paid`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <h2 className="text-lg font-bold text-berry-700">Needs payment</h2>
            {needsPayment.length === 0 ? (
              <div className="mt-3">
                <EmptyState
                  title={bills.length === 0 ? "No bills yet" : "All bills are paid"}
                  message={
                    bills.length === 0
                      ? "Use the form to add your first bill, like rent or Wi-Fi."
                      : "Nothing is waiting to be paid right now."
                  }
                />
              </div>
            ) : (
              <ul className="divide-y divide-berry-100">
                {needsPayment.map((bill) => (
                  <BillRow key={bill.id} bill={bill} roommates={roommates} today={today} />
                ))}
              </ul>
            )}
          </Card>

          {paid.length > 0 && (
            <Card>
              <h2 className="text-lg font-bold text-berry-700">Paid</h2>
              <ul className="divide-y divide-berry-100">
                {paid.map((bill) => (
                  <BillRow key={bill.id} bill={bill} roommates={roommates} today={today} />
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          {perRoommate.length > 0 && (
            <Card>
              <h2 className="text-lg font-bold text-berry-700">Who owes what</h2>
              <p className="mt-0.5 text-sm text-stone-600">Bills due in {month}</p>
              <ul className="mt-3 divide-y divide-berry-100">
                {perRoommate.map((x) => (
                  <li key={x.roommate.id} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-stone-900">
                        {x.roommate.name}
                        {!x.roommate.is_active && (
                          <span className="font-normal text-stone-500"> (former)</span>
                        )}
                      </span>
                      <span className="block text-xs text-stone-600">
                        Owes {formatCents(x.owes)} · paid {formatCents(x.paid)}
                      </span>
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${
                        x.left === 0 ? "bg-berry-100 text-berry-800" : "bg-white text-berry-700 ring-1 ring-berry-400"
                      }`}
                    >
                      {x.left === 0 ? (x.owes === 0 ? "Nothing due" : "✓ All paid") : `${formatCents(x.left)} left`}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card className="h-fit">
            <h2 className="mb-4 text-lg font-bold text-berry-700">Add a bill</h2>
            <BillForm roommates={formRoommates} today={today} />
          </Card>
        </div>
      </div>
    </div>
  );
}
