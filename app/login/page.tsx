import { Suspense } from "react";
import LoginForm from "./LoginForm";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <div className="mx-auto w-full max-w-sm py-4">
      <p className="mb-6 rounded-xl bg-sage-50 px-4 py-3 text-sm text-sage-900 ring-1 ring-sage-200">
        Roommate Receipts keeps track of shared bills and household purchases,
        and tells you whose turn it is to buy the next roll of paper towels.
      </p>
      {isSupabaseConfigured ? (
        <Suspense fallback={<LoginForm nextPath="/" />}>
          <LoginWithRedirect searchParams={searchParams} />
        </Suspense>
      ) : (
        <div className="rounded-2xl bg-amber-50 p-6 text-sm text-amber-900 ring-1 ring-amber-200">
          <h1 className="text-lg font-semibold">Supabase isn&apos;t set up yet</h1>
          <p className="mt-2">
            Copy <code>.env.example</code> to <code>.env.local</code>, add your
            Supabase project URL and key, then restart <code>npm run dev</code>.
          </p>
        </div>
      )}
    </div>
  );
}

async function LoginWithRedirect({
  searchParams,
}: {
  searchParams: PageProps<"/login">["searchParams"];
}) {
  const { next } = await searchParams;
  // Only allow redirects back to pages on this site.
  const nextPath =
    typeof next === "string" && next.startsWith("/") && !next.startsWith("//")
      ? next
      : "/";

  return <LoginForm nextPath={nextPath} />;
}
