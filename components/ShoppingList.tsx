import Link from "next/link";
import { StockBadge } from "@/components/ui";
import { shoppingList, stockStatus, unitLabel } from "@/lib/calc";
import type { InventoryItem } from "@/lib/types";

// Items that are running low or out of stock, built automatically from Inventory.
export default function ShoppingList({ inventory }: { inventory: InventoryItem[] }) {
  const items = shoppingList(inventory);

  return (
    <section
      aria-labelledby="shopping-list-title"
      className="h-full rounded-3xl bg-white p-6 shadow-soft ring-1 ring-berry-100"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="shopping-list-title" className="text-lg font-bold text-berry-700">
          Shopping list
        </h2>
        <Link href="/inventory" className="text-sm font-medium text-berry-700 hover:underline">
          Inventory →
        </Link>
      </div>

      {inventory.length === 0 ? (
        <p className="mt-3 text-sm text-stone-600">
          Track items like toilet paper or dish soap and anything running low will show up here.{" "}
          <Link href="/inventory" className="font-semibold text-berry-700 hover:underline">
            Start tracking
          </Link>
        </p>
      ) : items.length === 0 ? (
        <p className="mt-3 rounded-2xl bg-berry-50 px-4 py-3 text-sm text-stone-700">
          ✓ Everything is stocked. Nothing to buy right now.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-berry-100">
          {items.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
              <span className="min-w-0">
                <span className="block truncate font-semibold text-stone-900">{item.name}</span>
                <span className="block text-xs text-stone-600">
                  {unitLabel(item.quantity, item.unit)} left
                </span>
              </span>
              <StockBadge status={stockStatus(item)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
