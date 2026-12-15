import type { Metadata } from "next";
import ShoppingList from "@/components/ShoppingList";
import { Card, EmptyState, PageHeader, Stat } from "@/components/ui";
import { recommendNextBuyer, stockStatus } from "@/lib/calc";
import { loadHouseholdData } from "@/lib/data";
import { todayISO } from "@/lib/format";
import { AddItemForm, InventoryRow } from "./InventoryForms";

export const metadata: Metadata = { title: "Inventory" };

export default async function InventoryPage() {
  const { roommates, purchases, inventory } = await loadHouseholdData();
  const today = todayISO();
  const active = roommates.filter((r) => r.is_active).map((r) => ({ id: r.id, name: r.name }));
  const recommendation = recommendNextBuyer(roommates, purchases);

  const low = inventory.filter((i) => stockStatus(i) === "low").length;
  const out = inventory.filter((i) => stockStatus(i) === "out").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory"
        description="See how much of each household item is left. Tap “Used one” as things run out, and restock when someone buys more."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat highlight label="Items tracked" value={String(inventory.length)} />
        <Stat label="Running low" value={String(low)} />
        <Stat label="Out of stock" value={String(out)} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <h2 className="text-lg font-bold text-berry-700">Household items</h2>
            {inventory.length === 0 ? (
              <div className="mt-3">
                <EmptyState
                  title="Nothing tracked yet"
                  message="Tick “Track in inventory” when you log a purchase, or add something you already have."
                />
              </div>
            ) : (
              <ul className="divide-y divide-berry-100">
                {inventory.map((item) => (
                  <InventoryRow
                    key={item.id}
                    item={item}
                    roommates={active}
                    today={today}
                    defaultPayerId={recommendation?.roommate.id}
                  />
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <ShoppingList inventory={inventory} />
          <Card>
            <h2 className="text-lg font-bold text-berry-700">Track something you have</h2>
            <p className="mb-4 mt-0.5 text-sm text-stone-600">
              For items already at home. Nothing is added to anyone&apos;s spending.
            </p>
            <AddItemForm />
          </Card>
        </div>
      </div>
    </div>
  );
}
