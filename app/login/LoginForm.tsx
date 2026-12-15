"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

type Mode = "signin" | "signup";

export default function LoginForm({ nextPath }: { nextPath: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);

    const supabase = createClient();
    const { data, error } =
      mode === "signin"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password });

    if (error) {
      setError(error.message);
      setBusy(false);
      return;
    }

    if (!data.session) {
      // Happens only if "Confirm email" is still turned on in Supabase.
      setError(
        "Account created, but Supabase is asking for email confirmation. Turn off “Confirm email” in Supabase (Authentication → Sign In / Providers → Email)."
      );
      setBusy(false);
      return;
    }

    router.replace(nextPath);
    router.refresh();
  }

  const isSignIn = mode === "signin";
  const input =
    "mt-2 w-full rounded-lg border border-stone-300 px-3 py-2.5 outline-none focus:border-sage-500 focus:ring-2 focus:ring-sage-200";

  return (
    <div>
      <h1 className="text-3xl font-bold tracking-tight text-stone-900">
        {isSignIn ? "Log in" : "Create an account"}
      </h1>
      <p className="mt-1 text-sm text-stone-600">
        {isSignIn
          ? "Log in to see your household bills and purchases."
          : "Sign up with your email and a password."}
      </p>

      <form
        onSubmit={handleSubmit}
        className="mt-6 space-y-4 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-stone-200"
      >
        <div>
          <label htmlFor="email" className="block text-sm font-medium">
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={input}
          />
        </div>
        <div>
          <label htmlFor="password" className="block text-sm font-medium">
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete={isSignIn ? "current-password" : "new-password"}
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={input}
          />
          {!isSignIn && (
            <p className="mt-1 text-xs text-stone-500">At least 6 characters.</p>
          )}
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-sage-700 py-2.5 shadow-sm font-semibold text-white hover:bg-sage-800 disabled:opacity-60"
        >
          {busy ? "Please wait…" : isSignIn ? "Log in" : "Sign up"}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-stone-600">
        {isSignIn ? "New here?" : "Already have an account?"}{" "}
        <button
          type="button"
          onClick={() => {
            setMode(isSignIn ? "signup" : "signin");
            setError("");
          }}
          className="font-semibold text-sage-700 hover:underline"
        >
          {isSignIn ? "Create an account" : "Log in"}
        </button>
      </p>
    </div>
  );
}
