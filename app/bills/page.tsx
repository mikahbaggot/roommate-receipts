import type { Metadata } from "next";
import { Card, EmptyState, PageHeader, Stat } from "@/components/ui";
import { billsInMonth, splitEvenly, sumCents } from "@/lib/calc";
import { loadHouseholdData } from "@/lib/data";
import { formatCents, formatMonth, todayISO } from "@/lib/format";
import { BillForm, BillRow } from "./BillForms";

export const metadata: Metadata = { title: "Monthly Bills" };

export default async function BillsPage() {
  const { roommates, bills } = await loadHouseholdData();
  const today = todayISO();
  const active = roommates.filter((r) => r.is_active);

  const monthBills = billsInMonth(bills, today);
  const monthTotal = sumCents(monthBills, (b) => b.amount_cents);
  const shares = splitEvenly(monthTotal, active.length);

  const unpaid = bills.filter((b) => !b.is_paid);
  // Most recently due first for paid bills.
  const paid = bills.filter((b) => b.is_paid).reverse();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Monthly Bills"
        description="Rent, utilities, and subscriptions, split equally between current roommates."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat
          label={`Due in ${formatMonth(today)}`}
          value={formatCents(monthTotal)}
          note={`${monthBills.length} bill${monthBills.length === 1 ? "" : "s"}`}
        />
        <Stat
          label="Each roommate's share"
          value={active.length > 0 ? formatCents(shares[0] ?? 0) : "—"}
          note={
            active.length > 0
              ? `${formatMonth(today)} total ÷ ${active.length} roommate${active.length === 1 ? "" : "s"}`
              : "Add roommates to split bills"
          }
        />
        <Stat
          label="Unpaid (all months)"
          value={formatCents(sumCents(unpaid, (b) => b.amount_cents))}
          note={`${unpaid.length} bill${unpaid.length === 1 ? "" : "s"}`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <h2 className="mb-2 text-lg font-semibold text-stone-900">Unpaid</h2>
            {unpaid.length === 0 ? (
              <EmptyState
                title={bills.length === 0 ? "No bills yet" : "All bills are paid"}
                message={
                  bills.length === 0
                    ? "Use the form to add your first bill, like rent or Wi-Fi."
                    : "Nothing is waiting to be paid right now."
                }
              />
            ) : (
              <ul className="divide-y divide-stone-100">
                {unpaid.map((bill) => (
                  <BillRow
                    key={bill.id}
                    bill={bill}
                    roommates={roommates}
                    activeCount={active.length}
                    today={today}
                  />
                ))}
              </ul>
            )}
          </Card>

          {paid.length > 0 && (
            <Card>
              <h2 className="mb-2 text-lg font-semibold text-stone-900">Paid</h2>
              <ul className="divide-y divide-stone-100">
                {paid.map((bill) => (
                  <BillRow
                    key={bill.id}
                    bill={bill}
                    roommates={roommates}
                    activeCount={active.length}
                    today={today}
                  />
                ))}
              </ul>
            </Card>
          )}
        </div>

        <Card className="h-fit">
          <h2 className="mb-4 text-lg font-semibold text-stone-900">Add a bill</h2>
          <BillForm
            roommates={active.map((r) => ({ id: r.id, name: r.name }))}
            today={today}
          />
        </Card>
      </div>
    </div>
  );
}
