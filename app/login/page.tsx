import { Suspense } from "react";
import LoginForm from "./LoginForm";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <div className="mx-auto grid w-full max-w-4xl items-center gap-8 py-2 md:grid-cols-2 md:gap-12 md:py-8">
      <section className="relative overflow-hidden rounded-3xl bg-berry-100 p-7 ring-1 ring-berry-200 sm:p-9">
        <span
          aria-hidden
          className="pointer-events-none absolute -right-12 -top-12 size-40 rounded-full bg-berry-200"
        />
        <div className="relative">
          <p className="text-sm font-bold uppercase tracking-wider text-berry-700">
            Welcome home
          </p>
          <p className="mt-2 text-3xl font-extrabold leading-tight tracking-tight text-berry-800 sm:text-4xl">
            Shared living, minus the awkward money talk.
          </p>
          <ul className="mt-6 space-y-3 text-berry-900">
            {[
              "Split rent, Wi-Fi, and streaming bills evenly",
              "Log the toilet paper and dish soap runs",
              "See whose turn it is to buy next",
            ].map((item) => (
              <li key={item} className="flex items-start gap-3">
                <span
                  aria-hidden
                  className="mt-1.5 size-2.5 shrink-0 rounded-full bg-berry-400 ring-4 ring-white/70"
                />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className="mx-auto w-full max-w-sm">
        {isSupabaseConfigured ? (
          <Suspense fallback={<LoginForm nextPath="/" />}>
            <LoginWithRedirect searchParams={searchParams} />
          </Suspense>
        ) : (
          <div className="rounded-3xl bg-amber-50 p-6 text-sm text-amber-900 ring-1 ring-amber-200">
            <h1 className="text-lg font-semibold">Supabase isn&apos;t set up yet</h1>
            <p className="mt-2">
              Copy <code>.env.example</code> to <code>.env.local</code>, add your
              Supabase project URL and key, then restart <code>npm run dev</code>.
            </p>
          </div>
        )}
      </div>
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
