"use client";

import { btn } from "@/components/ui";

// Shown if a page fails to load (for example, Supabase is unreachable
// or the database tables haven't been created yet).
export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <div className="mx-auto max-w-lg rounded-3xl bg-white p-6 shadow-soft ring-1 ring-berry-100">
      <h1 className="text-xl font-extrabold text-berry-700">Something went wrong</h1>
      <p className="mt-2 text-stone-600">
        {error.message ||
          "We couldn't load your household. Check your internet connection and try again."}
      </p>
      <p className="mt-2 text-sm text-stone-500">
        Just set up Supabase? Make sure you ran <code>supabase/schema.sql</code>{" "}
        in the Supabase SQL Editor.
      </p>
      <button type="button" onClick={retry} className={`${btn.primary} mt-4`}>
        Try again
      </button>
    </div>
  );
}
