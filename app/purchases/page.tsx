import type { Metadata } from "next";
import ContributionChart from "@/components/ContributionChart";
import RecommendationCard from "@/components/RecommendationCard";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { contributions, recommendNextBuyer, sumCents } from "@/lib/calc";
import { loadHouseholdData } from "@/lib/data";
import { formatCents, todayISO } from "@/lib/format";
import { PurchaseForm, PurchaseRow } from "./PurchaseForms";

export const metadata: Metadata = { title: "Household Purchases" };

export default async function PurchasesPage() {
  const { roommates, purchases, inventory } = await loadHouseholdData();
  const today = todayISO();
  const active = roommates.filter((r) => r.is_active);

  const recommendation = recommendNextBuyer(roommates, purchases);
  const chartData = contributions(roommates, purchases, []).filter(
    (c) => c.roommate.is_active || c.purchaseCount > 0
  );
  const total = sumCents(purchases, (p) => p.cost_cents);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Household Purchases"
        description="Shared supplies like toilet paper, paper towels, and dish soap."
      />

      <RecommendationCard recommendation={recommendation} compact />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <h2 className="text-lg font-bold text-berry-700">All purchases</h2>
              <p className="text-sm text-stone-500">
                {purchases.length} · <span className="tabular-nums">{formatCents(total)}</span>
              </p>
            </div>
            {purchases.length === 0 ? (
              <EmptyState
                title="No purchases yet"
                message="When someone buys something for the whole house, log it here so it counts toward their share."
                action={
                  active.length === 0 ? { href: "/roommates", label: "Add roommates first" } : undefined
                }
              />
            ) : (
              <ul className="divide-y divide-berry-100">
                {purchases.map((p) => (
                  <PurchaseRow key={p.id} purchase={p} roommates={roommates} inventory={inventory} today={today} />
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <h2 className="mb-4 text-lg font-bold text-berry-700">Log a purchase</h2>
            {active.length === 0 ? (
              <p className="text-sm text-stone-600">
                Add at least one roommate before logging purchases.
              </p>
            ) : (
              <PurchaseForm
                key={recommendation?.roommate.id}
                roommates={active.map((r) => ({ id: r.id, name: r.name }))}
                inventory={inventory}
                today={today}
                defaultPayerId={recommendation?.roommate.id}
              />
            )}
          </Card>
          {chartData.length > 0 && (
            <Card>
              <h2 className="mb-4 text-lg font-bold text-berry-700">Who has contributed</h2>
              <ContributionChart data={chartData} highlightId={recommendation?.roommate.id} />
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
