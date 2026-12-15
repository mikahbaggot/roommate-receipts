import type { Metadata } from "next";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { contributions } from "@/lib/calc";
import { loadHouseholdData } from "@/lib/data";
import { AddRoommateForm, HouseholdNameForm, RoommateRow } from "./RoommateForms";

export const metadata: Metadata = { title: "Roommates" };

export default async function RoommatesPage() {
  const { household, roommates, bills, purchases } = await loadHouseholdData();
  const all = contributions(roommates, purchases, bills);
  const current = all.filter((c) => c.roommate.is_active);
  const former = all.filter((c) => !c.roommate.is_active);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Roommates"
        description="Everyone who shares the bills and household supplies."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <h2 className="mb-4 text-lg font-semibold text-stone-900">
              Current roommates{" "}
              <span className="font-normal text-stone-500">({current.length})</span>
            </h2>
            {current.length === 0 ? (
              <EmptyState
                title="No roommates yet"
                message="Add each person who lives in your household, including yourself."
              />
            ) : (
              <ul className="divide-y divide-stone-100">
                {current.map((c) => (
                  <RoommateRow key={c.roommate.id} contribution={c} />
                ))}
              </ul>
            )}
          </Card>

          {former.length > 0 && (
            <Card>
              <h2 className="text-lg font-semibold text-stone-900">Former roommates</h2>
              <p className="mb-2 mt-1 text-sm text-stone-500">
                Their past bills and purchases are kept in your history. They
                aren&apos;t included in equal shares or purchase turns.
              </p>
              <ul className="divide-y divide-stone-100">
                {former.map((c) => (
                  <RoommateRow key={c.roommate.id} contribution={c} />
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <h2 className="mb-3 text-lg font-semibold text-stone-900">Add a roommate</h2>
            <AddRoommateForm />
          </Card>
          <Card>
            <h2 className="mb-3 text-lg font-semibold text-stone-900">Household</h2>
            <HouseholdNameForm name={household.name} />
          </Card>
        </div>
      </div>
    </div>
  );
}
