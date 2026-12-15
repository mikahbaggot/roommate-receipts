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
    <header className="sticky top-0 z-10 border-b border-stone-200 bg-white/90 backdrop-blur">
      <div className="mx-auto w-full max-w-5xl px-4 sm:px-6">
        <div className="flex items-center justify-between gap-3 py-3">
          <Link href="/" className="flex items-center gap-2">
            <span
              aria-hidden
              className="grid size-8 place-items-center rounded-lg bg-sage-600 text-sm font-bold text-white"
            >
              RR
            </span>
            <span className="text-lg font-bold tracking-tight text-sage-800">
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
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-stone-600 hover:bg-stone-100"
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
