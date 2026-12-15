"use client";

import { createHousehold } from "@/app/actions";
import { FormError, useActionForm } from "@/components/forms";
import { btn, field } from "@/components/ui";

export default function SetupForm() {
  const { onSubmit, error, pending } = useActionForm(createHousehold);

  return (
    <form
      onSubmit={onSubmit}
      className="mt-6 space-y-5 rounded-3xl bg-white p-6 shadow-soft ring-1 ring-berry-100"
    >
      <div>
        <label htmlFor="name" className={field.label}>
          Household name
        </label>
        <input
          id="name"
          name="name"
          required
          maxLength={80}
          placeholder="e.g. Maple Street Apartment"
          className={field.input}
        />
      </div>
      <div>
        <label htmlFor="roommates" className={field.label}>
          Roommates <span className="font-normal text-stone-500">(optional)</span>
        </label>
        <textarea
          id="roommates"
          name="roommates"
          rows={4}
          placeholder={"Alex\nJordan\nSam"}
          className={field.input}
        />
        <p className={field.hint}>One name per line. Include yourself!</p>
      </div>
      <FormError message={error} />
      <button type="submit" disabled={pending} className={`${btn.primary} w-full`}>
        {pending ? "Creating…" : "Create household"}
      </button>
    </form>
  );
}
