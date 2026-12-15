import Link from "next/link";
import { connection } from "next/server";
import { signOut } from "@/app/actions";
import NavLinks from "@/components/NavLinks";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export default async function SiteHeader() {
  await connection();
  let email: string | null = null;
  if (isSupabaseConfigured) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    email = user?.email ?? null;
  }

  return (
    <header className="sticky top-0 z-10 border-b border-berry-100 bg-white/95 backdrop-blur">
      <div className="mx-auto w-full max-w-5xl px-4 sm:px-6">
        <div className="flex items-center justify-between gap-3 py-3">
          <Link href="/" className="flex items-center gap-2">
            <span
              aria-hidden
              className="grid size-9 place-items-center rounded-2xl bg-berry-700 text-sm font-extrabold text-white shadow-sm ring-4 ring-berry-100"
            >
              RR
            </span>
            <span className="text-lg font-extrabold tracking-tight text-berry-700">
              Roommate Receipts
            </span>
          </Link>
          {email && (
            <form action={signOut} className="flex items-center gap-2">
              <span className="hidden max-w-48 truncate text-sm text-stone-500 sm:inline">
                {email}
              </span>
              <button
                type="submit"
                className="rounded-full px-3.5 py-1.5 text-sm font-semibold text-berry-700 ring-1 ring-berry-200 transition-colors hover:bg-berry-50"
              >
                Sign out
              </button>
            </form>
          )}
        </div>
        {email && <NavLinks />}
      </div>
    </header>
  );
}
