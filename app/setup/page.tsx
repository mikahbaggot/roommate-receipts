import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import SetupForm from "./SetupForm";

export const metadata: Metadata = { title: "Create your household" };

export default async function SetupPage() {
  await connection();
  if (!isSupabaseConfigured) redirect("/login");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: household } = await supabase
    .from("households")
    .select("id")
    .eq("owner_id", user.id)
    .maybeSingle();
  if (household) redirect("/");

  return (
    <div className="mx-auto w-full max-w-lg py-4">
      <h1 className="text-3xl font-extrabold tracking-tight text-berry-700">
        Create your household
      </h1>
      <p className="mt-1 text-stone-600">
        Name your place and add the people who live there. You can add, edit,
        or remove roommates any time.
      </p>
      <SetupForm />
    </div>
  );
}
